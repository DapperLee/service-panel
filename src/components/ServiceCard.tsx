import type { ServiceView, State } from "../types";
import { api } from "../lib/api";
import { PLATFORM } from "../lib/os";

const STATE_LABEL: Record<State, string> = {
  stopped: "已停止",
  starting: "启动中",
  running: "运行中",
  stopping: "停止中",
  unhealthy: "不健康",
  crashed: "已崩溃",
  restarting: "重启中",
};

const DRIVER_LABEL: Record<string, string> = {
  command: "进程",
  windows_service: PLATFORM.card,
  docker: "Docker",
};

function timeAgo(tsSec: number): string {
  const d = Math.max(0, Math.floor(Date.now() / 1000) - tsSec);
  if (d < 60) return `${d}秒前`;
  if (d < 3600) return `${Math.floor(d / 60)}分钟前`;
  return `${Math.floor(d / 3600)}小时前`;
}

interface Props {
  svc: ServiceView;
  selected: boolean;
  onSelect: (id: string) => void;
  onEdit: (svc: ServiceView) => void;
  onChanged: () => void;
}

// 后端拿不到宿主进程时给 null（共享宿主服务、macOS 上的容器），显示「—」而不是 0，
// 不把「测不到」伪装成「没占用」
const metric = (v: number | null, unit: string) => (v === null ? "—" : `${v.toFixed(0)}${unit}`);

export default function ServiceCard({
  svc,
  selected,
  onSelect,
  onEdit,
  onChanged,
}: Props) {
  const running = svc.state === "running";
  // 坏配置（DPAPI 解不开/数据损坏）时后端会拒绝启动，这里同步置灰，避免无效点击
  const broken = !svc.configOk;
  const transitioning =
    svc.state === "starting" ||
    svc.state === "stopping" ||
    svc.state === "restarting";

  const target = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (e) {
      // 后端拒绝操作（坏配置/占用等）时不再抛未处理拒绝；错误详情由后端
      // 通过状态事件写进 svc.lastError，onChanged 刷新后显示在卡片上。
      console.error(e);
    } finally {
      onChanged();
    }
  };

  return (
    <div
      className={`card${selected ? " selected" : ""}`}
      onClick={() => onSelect(svc.id)}
    >
      <div className="head">
        <span className={`dot ${svc.state}`} />
        <span className="name">{svc.name}</span>
        <span className="tag">{DRIVER_LABEL[svc.spec.driver]}</span>
      </div>

      <div className="meta">
        <span>{STATE_LABEL[svc.state]}</span>
        {svc.pid ? <span>PID {svc.pid}</span> : null}
        {svc.chosenPort ? <span>端口 {svc.chosenPort}</span> : null}
        {running && (
          <>
            <span>CPU {metric(svc.cpu, "%")}</span>
            <span>MEM {metric(svc.memMb, "MB")}</span>
          </>
        )}
      </div>

      {svc.crashCount > 0 && (
        <div className="crash-badge" title="异常退出后自动重启过；点「启动」可清除该提示">
          ⚠ 崩溃 {svc.crashCount} 次
          {svc.lastCrash ? ` · ${svc.lastCrash.reason}` : ""}
          {svc.lastCrash ? ` · ${timeAgo(svc.lastCrash.ts)}` : ""}
        </div>
      )}

      {svc.portConflict ? (
        <div className="port-conflict">
          <div className="pc-head">
            ⚠ 端口 {svc.portConflict.port} 被占用
          </div>
          <div className="pc-who">
            PID {svc.portConflict.pid} · {svc.portConflict.processName}
            {svc.portConflict.commandLine ? ` · ${svc.portConflict.commandLine}` : ""}
          </div>
          <div className="pc-actions">
            {svc.portConflict.switchable ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  target(() => api.resolvePortConflict(svc.id, "switch_port"));
                }}
              >
                换端口启动
              </button>
            ) : null}
            <button
              onClick={(e) => {
                e.stopPropagation();
                target(() => api.resolvePortConflict(svc.id, "wait_release"));
              }}
            >
              等端口释放
            </button>
            <button
              className="danger"
              onClick={(e) => {
                e.stopPropagation();
                // 结束占用者可能干掉别人的服务，必须让用户看清是谁再点头
                if (
                  confirm(
                    `结束占用端口 ${svc.portConflict!.port} 的进程？\n\n` +
                      `PID ${svc.portConflict!.pid} · ${svc.portConflict!.processName}\n` +
                      `${svc.portConflict!.commandLine}\n\n` +
                      `该进程会被强制结束（连同它派生的子进程）。`,
                  )
                ) {
                  target(() => api.resolvePortConflict(svc.id, "kill_listener"));
                }
              }}
            >
              结束占用者
            </button>
          </div>
          {!svc.portConflict.switchable ? (
            <div className="pc-note">
              端口写在应用自己的配置里，面板换不了；要腾出端口得先结束占用者，
              或去应用配置里改端口。
            </div>
          ) : null}
        </div>
      ) : null}

      {svc.lastError && <div className="err">{svc.lastError}</div>}

      <div className="actions">
        {running || svc.desired === "running" ? (
          <button
            disabled={transitioning}
            onClick={(e) => {
              e.stopPropagation();
              target(() => api.stop(svc.id));
            }}
          >
            停止
          </button>
        ) : (
          <button
            className="primary"
            disabled={transitioning || broken}
            onClick={(e) => {
              e.stopPropagation();
              target(() => api.start(svc.id));
            }}
          >
            启动
          </button>
        )}
        <button
          disabled={transitioning || broken}
          onClick={(e) => {
            e.stopPropagation();
            target(() => api.restart(svc.id));
          }}
        >
          重启
        </button>
        <button
          className="ghost"
          onClick={(e) => {
            e.stopPropagation();
            onEdit(svc);
          }}
        >
          编辑
        </button>
        <button
          className="ghost danger"
          onClick={(e) => {
            e.stopPropagation();
            if (confirm(`删除服务「${svc.name}」？`)) {
              target(() => api.remove(svc.id));
            }
          }}
        >
          删除
        </button>
      </div>
    </div>
  );
}
