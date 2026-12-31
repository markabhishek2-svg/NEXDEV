// src/pages/Help.jsx  - "About NEXDEV": what every page and button does.
const SECTIONS = [
  {
    title: "Dashboard",
    intro: "Your starting point. It shows what to work on next and a snapshot of your workspace.",
    items: [
      ["Recommended next action", "The one task NEXDEV suggests you do next, with a plain-language reason."],
      ["Refresh", "Recalculates the recommendation from your latest tasks."],
      ["Why this score?", "Shows exactly how many points each factor added: tasks unblocked, deadline, project importance, idle time and priority."],
      ["Other options", "The next best tasks, in case you want an alternative."],
      ["Try with demo data", "Appears when you have no tasks. Loads sample projects and tasks so you can see NEXDEV work."],
      ["Stat boxes and Developer Insight", "Counts of your projects, tasks, goals and notes, plus a short observation about your workload."],
    ],
  },
  {
    title: "Projects",
    intro: "The bigger pieces of work you are building.",
    items: [
      ["Create and edit projects", "Give a project a name, description, tech stack and status."],
      ["Progress", "Calculated from the tasks that belong to the project."],
    ],
  },
  {
    title: "Tasks",
    intro: "Everything you need to do. This is the data the recommendation is built from.",
    items: [
      ["+ Add Task", "Creates a task with a title, an optional project, a priority and an optional due date."],
      ["Checkbox", "Marks a task complete (or reopens it). A blocked task cannot be completed until its prerequisites are done."],
      ["+ Blocked by...", "Says that this task cannot start until another task is finished. NEXDEV prevents circular dependencies."],
      ["Blocked badge", "Shown on a task that still has unfinished prerequisites. Blocked tasks are never recommended."],
      ["Needs: ... and the x button", "The tasks this one is waiting on. The x removes the dependency."],
      ["Edit and Delete", "Change a task's details, or remove it."],
    ],
  },
  {
    title: "GitHub",
    intro: "Connects your public GitHub profile.",
    items: [
      ["Connect", "Enter your GitHub username to see your public profile, repositories, stars and top language."],
      ["Disconnect", "Removes the saved username. Only public GitHub information is used."],
    ],
  },
  {
    title: "Analytics",
    intro: "Progress and health signals across your workspace.",
    items: [
      ["Progress cards", "Average project progress, task completion and goal progress."],
      ["Project health and task signals", "Highlights stalled or at-risk work using your project and task data."],
    ],
  },
  {
    title: "Settings",
    intro: "Your account.",
    items: [
      ["Account and Sign out", "Shows who is signed in and lets you sign out."],
      ["Change password", "Sets a new password for your account."],
      ["Demo data", "Loads or removes the sample workspace. Removing it deletes only the projects named \"Demo: ...\" and their tasks."],
    ],
  },
];

const note = { margin: "6px 0 0", fontSize: 13 };

function Help() {
  return (
    <div className="settings-page">
      <div className="page-header">
        <div>
          <h1>About NEXDEV</h1>
          <p>NEXDEV is a developer workspace that tells you what to work on next, and explains why.</p>
        </div>
      </div>

      <div className="settings-section">
        <h2>How the recommendation works</h2>
        <p style={note}>
          NEXDEV never guesses. It ignores finished tasks and tasks that are blocked, then scores every remaining task
          on how many other tasks it unblocks, how close its deadline is, how important its project is, how long it has
          been untouched, and its priority. The highest score becomes your recommended next action. The AI only
          explains the result in plain words. It does not choose the task.
        </p>
      </div>

      {SECTIONS.map((section) => (
        <div className="settings-section" key={section.title}>
          <h2>{section.title}</h2>
          <p style={note}>{section.intro}</p>
          <ul style={{ margin: "14px 0 0", paddingLeft: 20 }}>
            {section.items.map(([name, text]) => (
              <li key={name} style={{ marginBottom: 8, fontSize: 14, lineHeight: 1.5 }}>
                <strong>{name}.</strong> {text}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default Help;