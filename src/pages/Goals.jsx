import { useEffect, useState } from "react";
import { supabase } from "../auth/supabase";
import { useAuth } from "../auth/AuthContext";

function Goals() {
  const { user } = useAuth();

  const [goals, setGoals] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    progress: 0,
    deadline: "",
  });

  /* =========================================
     LOAD GOALS
  ========================================= */

  useEffect(() => {
    if (!user) return;

    fetchGoals();
  }, [user]);

  const fetchGoals = async () => {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("goals")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Could not load goals:", error);
      setError(error.message);
      setLoading(false);
      return;
    }

    setGoals(data || []);
    setLoading(false);
  };

  /* =========================================
     FORM INPUT
  ========================================= */

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  /* =========================================
     RESET FORM
  ========================================= */

  const resetForm = () => {
    setForm({
      title: "",
      description: "",
      progress: 0,
      deadline: "",
    });

    setEditingGoalId(null);
    setShowForm(false);
  };

  /* =========================================
     CREATE GOAL
  ========================================= */

  const addGoal = async (e) => {
    e.preventDefault();

    setError("");

    if (!form.title.trim()) {
      alert("Please enter a goal title.");
      return;
    }

    if (!user) {
      setError("You must be logged in to create a goal.");
      return;
    }

    const progress = Math.min(
      100,
      Math.max(0, Number(form.progress))
    );

    const newGoal = {
      user_id: user.id,
      title: form.title.trim(),
      description: form.description.trim(),
      progress,
      deadline: form.deadline.trim(),
    };

    const { data, error } = await supabase
      .from("goals")
      .insert([newGoal])
      .select()
      .single();

    if (error) {
      console.error("Could not create goal:", error);
      setError(error.message);
      return;
    }

    /* =========================================
       LOG GOAL CREATED
    ========================================= */

    

    

    setGoals((currentGoals) => [
      data,
      ...currentGoals,
    ]);

    resetForm();
  };

  /* =========================================
     START EDITING
  ========================================= */

  const startEditing = (goal) => {
    setError("");

    setForm({
      title: goal.title || "",
      description: goal.description || "",
      progress: goal.progress ?? 0,
      deadline: goal.deadline || "",
    });

    setEditingGoalId(goal.id);
    setShowForm(true);
  };

  /* =========================================
     UPDATE GOAL
  ========================================= */

  const updateGoal = async (e) => {
    e.preventDefault();

    setError("");

    if (!form.title.trim()) {
      alert("Please enter a goal title.");
      return;
    }

    if (!user) {
      setError("You must be logged in to update a goal.");
      return;
    }

    const existingGoal = goals.find(
      (goal) => goal.id === editingGoalId
    );

    if (!existingGoal) {
      setError("Goal not found.");
      return;
    }

    const progress = Math.min(
      100,
      Math.max(0, Number(form.progress))
    );

    const updatedGoal = {
      title: form.title.trim(),
      description: form.description.trim(),
      progress,
      deadline: form.deadline.trim(),
    };

    const { data, error } = await supabase
      .from("goals")
      .update(updatedGoal)
      .eq("id", editingGoalId)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      console.error("Could not update goal:", error);
      setError(error.message);
      return;
    }

    /* =========================================
       DETERMINE ACTIVITY TYPE
    ========================================= */

    const eventType =
      data.progress === 100 &&
      existingGoal.progress !== 100
        ? "GOAL_COMPLETED"
        : "GOAL_UPDATED";

    /* =========================================
       LOG GOAL ACTIVITY
    ========================================= */

    

    

    setGoals((currentGoals) =>
      currentGoals.map((goal) =>
        goal.id === editingGoalId
          ? data
          : goal
      )
    );

    resetForm();
  };

  /* =========================================
     DELETE GOAL
  ========================================= */

  const deleteGoal = async (id) => {
    setError("");

    const goal = goals.find(
      (currentGoal) => currentGoal.id === id
    );

    if (!goal) {
      setError("Goal not found.");
      return;
    }

    if (!user) {
      setError("You must be logged in to delete a goal.");
      return;
    }

    const confirmed = window.confirm(
      `Delete "${goal.title}"?\n\nThis action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    const { error } = await supabase
      .from("goals")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error("Could not delete goal:", error);
      setError(error.message);
      return;
    }

    /* =========================================
       LOG GOAL DELETED
    ========================================= */

    

    

    setGoals((currentGoals) =>
      currentGoals.filter(
        (currentGoal) => currentGoal.id !== id
      )
    );

    if (editingGoalId === id) {
      resetForm();
    }
  };

  /* =========================================
     LOADING
  ========================================= */

  if (loading) {
    return (
      <div className="goals-page">
        <div className="page-header">
          <div>
            <h1>Goals</h1>

            <p>
              Loading your goals...
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* =========================================
     RENDER
  ========================================= */

  return (
    <div className="goals-page">

      {/* HEADER */}

      <div className="page-header">

        <div>
          <h1>
            Goals
          </h1>

          <p>
            Set goals and track your development
            progress.
          </p>
        </div>

        <button
          className="new-project-btn"
          onClick={() => {
            if (showForm) {
              resetForm();
            } else {
              setShowForm(true);
            }
          }}
        >
          {showForm
            ? "Cancel"
            : "+ New Goal"}
        </button>

      </div>

      {/* ERROR */}

      {error && (
        <div className="auth-error">
          {error}
        </div>
      )}

      {/* FORM */}

      {showForm && (
        <form
          className="goal-form"
          onSubmit={
            editingGoalId !== null
              ? updateGoal
              : addGoal
          }
        >

          <h2>
            {editingGoalId !== null
              ? "Edit Goal"
              : "Create Goal"}
          </h2>

          <input
            type="text"
            name="title"
            placeholder="Goal title"
            value={form.title}
            onChange={handleChange}
          />

          <textarea
            name="description"
            placeholder="What do you want to achieve?"
            value={form.description}
            onChange={handleChange}
          />

          <label>
            Progress: {form.progress}%
          </label>

          <input
            type="range"
            name="progress"
            min="0"
            max="100"
            value={form.progress}
            onChange={handleChange}
          />

          <input
            type="text"
            name="deadline"
            placeholder="Deadline e.g. December 2026"
            value={form.deadline}
            onChange={handleChange}
          />

          <button type="submit">
            {editingGoalId !== null
              ? "Update Goal"
              : "Create Goal"}
          </button>

        </form>
      )}

      {/* GOALS */}

      <div className="goals-grid">

        {goals.length === 0 ? (

          <div className="goal-card">

            <h2>
              No goals yet
            </h2>

            <p>
              Create your first development
              goal above.
            </p>

          </div>

        ) : (

          goals.map((goal) => (

            <div
              className="goal-card"
              key={goal.id}
            >

              {/* GOAL HEADER */}

              <div className="goal-header">

                <h2>
                  {goal.title}
                </h2>

                <span>
                  {goal.progress}%
                </span>

              </div>

              {/* DESCRIPTION */}

              <p>
                {goal.description ||
                  "No description provided."}
              </p>

              {/* PROGRESS */}

              <div className="goal-progress">

                <div className="progress-bar">

                  <div
                    className="progress-fill"
                    style={{
                      width:
                        `${goal.progress}%`,
                    }}
                  />

                </div>

              </div>

              {/* DEADLINE */}

              <div className="goal-footer">

                <span>
                  Deadline:{" "}
                  {goal.deadline ||
                    "Not set"}
                </span>

              </div>

              {/* ACTIONS */}

              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  marginTop: "15px",
                }}
              >

                <button
                  type="button"
                  onClick={() =>
                    startEditing(goal)
                  }
                >
                  Edit
                </button>

                <button
                  type="button"
                  className="delete-note"
                  onClick={() =>
                    deleteGoal(goal.id)
                  }
                >
                  Delete
                </button>

              </div>

            </div>

          ))

        )}

      </div>

    </div>
  );
}

export default Goals;
