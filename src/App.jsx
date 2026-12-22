import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import "./App.css";

import Sidebar from "./components/Sidebar";
import ProtectedRoute from "./auth/ProtectedRoute";

import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

import Dashboard from "./pages/Dashboard";
import Projects from "./pages/Projects";
import Tasks from "./pages/Tasks";
import Goals from "./pages/Goals";
import Github from "./pages/Github";
import Analytics from "./pages/Analytics";
import Notes from "./pages/Notes";
import Settings from "./pages/Settings";


import AIContextTest from "./components/AIContextTest";
import AIReasoningTest from "./components/AIReasoningTest";
import AIPromptTest from "./components/AIPromptTest";

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* =========================
            PUBLIC ROUTES
        ========================= */}

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/signup"
          element={<Signup />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />


        {/* =========================
            PROTECTED APPLICATION
        ========================= */}

        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <div className="app">

                <Sidebar />

                <main className="main-content">

                  <Routes>

                    {/* Dashboard */}
                    <Route
                      path="/"
                      element={<Dashboard />}
                    />

                    {/* Core workspace */}
                    <Route
                      path="/projects"
                      element={<Projects />}
                    />

                    <Route
                      path="/tasks"
                      element={<Tasks />}
                    />

                    <Route
                      path="/goals"
                      element={<Goals />}
                    />

                    

                    <Route
                      path="/github"
                      element={<Github />}
                    />

                    <Route
                      path="/analytics"
                      element={<Analytics />}
                    />

                    <Route
                      path="/notes"
                      element={<Notes />}
                    />

                    <Route
                      path="/settings"
                      element={<Settings />}
                    />


                    {/* =========================
                        AI DEVELOPMENT TESTS
                    ========================= */}

                    <Route
                      path="/ai-context-test"
                      element={<AIContextTest />}
                    />

                    <Route
                      path="/ai-reasoning-test"
                      element={<AIReasoningTest />}
                    />

                    <Route
                      path="/ai-prompt-test"
                      element={<AIPromptTest />}
                    />

                  </Routes>

                </main>

              </div>
            </ProtectedRoute>
          }
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;