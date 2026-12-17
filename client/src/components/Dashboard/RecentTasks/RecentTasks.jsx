import {
  useEffect,
  useState,
} from "react";

import "./RecentTasks.css";

import {
  getRecentTasks,
} from "../../../services/dashboardService";

const RecentTasks = () => {
  const [tasks, setTasks] =
    useState([]);
  const [loading, setLoading] =
    useState(true);
  const [loadError, setLoadError] =
    useState(false);

  useEffect(() => {
    const loadTasks = async () => {
      try {
        const response =
          await getRecentTasks();

        setTasks(
          response.data.slice(0, 5)
        );
      } catch (error) {
        setLoadError(true);
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    loadTasks();
  }, []);

  return (
    <section className="recent-tasks">
      <div className="section-heading">
        <div>
          <h2>Recent Tasks</h2>
          <p>
            Latest activity across the
            workspace
          </p>
        </div>
      </div>

      {loading ? (
        <div className="empty-dashboard" role="status">
          Loading tasks...
        </div>
      ) : loadError ? (
        <div className="empty-dashboard error" role="alert">
          Tasks could not be loaded.
        </div>
      ) : tasks.length === 0 ? (
        <div className="empty-dashboard">
          No tasks created yet.
        </div>
      ) : (
        tasks.map((task) => (
          <div
            className="recent-task-row"
            key={task.id}
          >
            <span
              className={`task-status-dot ${
                task.status === "Completed"
                  ? "done"
                  : task.status ===
                    "In Progress"
                  ? "working"
                  : ""
              }`}
            />

            <div>
              <strong>
                {task.title}
              </strong>

              <p>
                {task.assigned_name ||
                  "Unassigned"}
                {task.assigned_user?.memberId
                  ? ` (${task.assigned_user.memberId})`
                  : ""}{" "}
                • {task.status}
              </p>
            </div>

            <span
              className={`priority-chip ${
                task.priority
                  ?.toLowerCase()
              }`}
            >
              {task.priority}
            </span>
          </div>
        ))
      )}
    </section>
  );
};

export default RecentTasks;