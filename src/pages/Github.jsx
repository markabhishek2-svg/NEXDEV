import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { supabase } from "../auth/supabase";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Github() {
  const { user, loading: authLoading } = useAuth();

  const [username, setUsername] = useState("");
  const [githubUser, setGithubUser] = useState(null);
  const [repositories, setRepositories] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [backendUnavailable, setBackendUnavailable] =
    useState(false);

  const [hasSavedConnection, setHasSavedConnection] =
    useState(false);

  // =========================================
  // GET AUTHENTICATED SUPABASE TOKEN
  // =========================================

  const getAuthHeaders = async () => {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error(
        "Your session has expired. Please sign in again."
      );
    }

    return {
      Authorization: `Bearer ${session.access_token}`,
    };
  };

  // =========================================
  // CHECK WHETHER BACKEND IS UNAVAILABLE
  // =========================================

  const isBackendError = (error) => {
    if (!error) return false;

    if (error.code === "BACKEND_UNAVAILABLE") {
      return true;
    }

    if (
      error instanceof TypeError &&
      error.message?.toLowerCase().includes("fetch")
    ) {
      return true;
    }

    if (
      error.message?.includes("ERR_CONNECTION_REFUSED") ||
      error.message?.includes("Failed to fetch")
    ) {
      return true;
    }

    return false;
  };

  // =========================================
  // CENTRALIZED API REQUEST
  // =========================================

  const apiRequest = async (endpoint, options = {}) => {
    let response;

    try {
      response = await fetch(
        `${API_BASE_URL}${endpoint}`,
        options
      );
    } catch (error) {
      const backendError = new Error(
        "NEXDEV backend is unavailable."
      );

      backendError.code = "BACKEND_UNAVAILABLE";

      throw backendError;
    }

    let result = null;

    try {
      result = await response.json();
    } catch {
      result = null;
    }

    if (!response.ok) {
      throw new Error(
        result?.message ||
          `Request failed with status ${response.status}.`
      );
    }

    return result;
  };

  // =========================================
  // LOAD SAVED GITHUB CONNECTION
  // =========================================

  useEffect(() => {
    if (!authLoading && user) {
      loadSavedConnection();
    }
  }, [authLoading, user]);

  const loadSavedConnection = async () => {
    try {
      setLoading(true);
      setError("");
      setBackendUnavailable(false);

      const authHeaders = await getAuthHeaders();

      const result = await apiRequest(
        "/api/github/connection",
        {
          method: "GET",
          headers: authHeaders,
        }
      );

      if (result.data?.github_username) {
        const savedUsername =
          result.data.github_username;

        setUsername(savedUsername);
        setHasSavedConnection(true);

        await loadGithubData();
      } else {
        setHasSavedConnection(false);
      }
    } catch (error) {
      console.warn(
        "GitHub connection loading:",
        error
      );

      if (isBackendError(error)) {
        setBackendUnavailable(true);
        setError("");
        setGithubUser(null);
        setRepositories([]);
      } else {
        setError(
          error.message ||
            "Unable to load GitHub connection."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // =========================================
  // LOAD GITHUB DATA
  // =========================================

  const loadGithubData = async () => {
    try {
      setLoading(true);
      setError("");
      setBackendUnavailable(false);

      const authHeaders = await getAuthHeaders();

      const result = await apiRequest(
        "/api/github/data",
        {
          method: "GET",
          headers: authHeaders,
        }
      );

      if (!result.data) {
        throw new Error(
          "No GitHub data received."
        );
      }

      // =========================================
      // PROFILE + STATS
      // =========================================

      setGithubUser({
        ...result.data.profile,
        ...result.data.stats,
      });

      // =========================================
      // REPOSITORIES
      // =========================================

      setRepositories(
        Array.isArray(result.data.repositories)
          ? result.data.repositories
          : []
      );

      setBackendUnavailable(false);
    } catch (error) {
      console.warn(
        "GitHub data loading:",
        error
      );

      if (isBackendError(error)) {
        setBackendUnavailable(true);
        setError("");
      } else {
        setError(
          error.message ||
            "Unable to load GitHub data."
        );
      }

      setGithubUser(null);
      setRepositories([]);
    } finally {
      setLoading(false);
    }
  };

  // =========================================
  // CONNECT GITHUB
  // =========================================

  const connectGithub = async (e) => {
    e.preventDefault();

    const cleanUsername = username.trim();

    if (!cleanUsername) {
      setError(
        "Please enter a GitHub username."
      );
      return;
    }

    try {
      setLoading(true);
      setError("");
      setBackendUnavailable(false);

      // -----------------------------------------
      // GET LOGGED-IN USER TOKEN
      // -----------------------------------------

      const authHeaders =
        await getAuthHeaders();

      // -----------------------------------------
      // SAVE GITHUB USERNAME
      // -----------------------------------------

      await apiRequest(
        "/api/github/connection",
        {
          method: "POST",

          headers: {
            ...authHeaders,
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            github_username: cleanUsername,
          }),
        }
      );

      // -----------------------------------------
      // SAVE CONNECTION STATE
      // -----------------------------------------

      setUsername(cleanUsername);
      setHasSavedConnection(true);

      // -----------------------------------------
      // LOG GITHUB CONNECTION
      // -----------------------------------------

      

      // -----------------------------------------
      // LOAD REAL GITHUB DATA
      // -----------------------------------------

      await loadGithubData();
    } catch (error) {
      console.warn(
        "Connect GitHub:",
        error
      );

      if (isBackendError(error)) {
        setBackendUnavailable(true);
        setError("");
      } else {
        setError(
          error.message ||
            "Unable to connect GitHub."
        );
      }

      setGithubUser(null);
      setRepositories([]);
    } finally {
      setLoading(false);
    }
  };

  // =========================================
  // DISCONNECT GITHUB
  // =========================================

  const disconnectGithub = async () => {
    try {
      setLoading(true);
      setError("");
      setBackendUnavailable(false);

      const authHeaders =
        await getAuthHeaders();

      const disconnectedUsername =
        username;

      await apiRequest(
        "/api/github/connection",
        {
          method: "DELETE",
          headers: authHeaders,
        }
      );

      // -----------------------------------------
      // LOG GITHUB DISCONNECTION
      // -----------------------------------------

      

      // -----------------------------------------
      // CLEAR LOCAL STATE
      // -----------------------------------------

      setGithubUser(null);
      setRepositories([]);
      setUsername("");
      setHasSavedConnection(false);
      setError("");
    } catch (error) {
      console.warn(
        "Disconnect GitHub:",
        error
      );

      if (isBackendError(error)) {
        setBackendUnavailable(true);
        setError("");
      } else {
        setError(
          error.message ||
            "Unable to disconnect GitHub."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // =========================================
  // AUTH LOADING
  // =========================================

  if (authLoading) {
    return (
      <div className="github-page">
        <div className="dashboard-section">
          <p>Loading GitHub...</p>
        </div>
      </div>
    );
  }

  // =========================================
  // MAIN UI
  // =========================================

  return (
    <div className="github-page">

      {/* =====================================
          HEADER
      ====================================== */}

      <div className="page-header">
        <div>
          <h1>GitHub</h1>

          <p>
            Connect your GitHub profile and track
            your development activity.
          </p>
        </div>
      </div>

      {/* =====================================
          BACKEND UNAVAILABLE
      ====================================== */}

      {backendUnavailable ? (
        <div className="dashboard-section">

          <h2>
            GitHub service unavailable
          </h2>

          <p>
            NEXDEV could not connect to its
            backend server.
          </p>

          <p
            style={{
              marginTop: "8px",
              color: "#666",
            }}
          >
            Make sure the NEXDEV backend is
            running on port 5000.
          </p>

          <button
            type="button"
            onClick={loadSavedConnection}
            disabled={loading}
            style={{
              marginTop: "15px",
            }}
          >
            {loading
              ? "Retrying..."
              : "Retry Connection"}
          </button>

        </div>
      ) : (
        <>
          {/* =====================================
              LOADING
          ====================================== */}

          {loading && !githubUser && (
            <div className="dashboard-section">
              <p>Loading GitHub...</p>
            </div>
          )}

          {/* =====================================
              CONNECT SCREEN
          ====================================== */}

          {!githubUser &&
          !loading &&
          !hasSavedConnection ? (
            <div className="github-connect">

              <h2>
                Connect GitHub
              </h2>

              <p>
                Enter your GitHub username to load
                your real public GitHub data.
              </p>

              <form
                onSubmit={connectGithub}
              >

                <input
                  type="text"
                  placeholder="GitHub username"
                  value={username}
                  onChange={(e) =>
                    setUsername(
                      e.target.value
                    )
                  }
                />

                <button
                  type="submit"
                  disabled={loading}
                >
                  {loading
                    ? "Connecting..."
                    : "Connect GitHub"}
                </button>

              </form>

              {error && (
                <p
                  style={{
                    color: "#d64545",
                    marginTop: "15px",
                  }}
                >
                  {error}
                </p>
              )}

            </div>
          ) : (
            <div>

              {/* =================================
                  SAVED CONNECTION BUT DATA FAILED
              ================================== */}

              {!githubUser &&
              hasSavedConnection &&
              !loading && (
                <div className="dashboard-section">

                  <h2>
                    Unable to load GitHub data
                  </h2>

                  <p>
                    Your GitHub connection is saved,
                    but NEXDEV could not retrieve
                    your GitHub data.
                  </p>

                  {error && (
                    <p
                      style={{
                        color: "#d64545",
                        marginTop: "15px",
                      }}
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={loadGithubData}
                    disabled={loading}
                    style={{
                      marginTop: "15px",
                    }}
                  >
                    {loading
                      ? "Retrying..."
                      : "Retry GitHub Data"}
                  </button>
                  <button
                    type="button"
                    onClick={disconnectGithub}
                    disabled={loading}
                    style={{
                      marginTop: "15px",
                      marginLeft: "10px",
                    }}
                  >
                    Use a different username
                  </button>

                </div>
              )}

              {githubUser && (
                <>

                  {/* =================================
                      PROFILE
                  ================================== */}

                  <div className="github-profile">

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "15px",
                      }}
                    >

                      <img
                        src={githubUser.avatar}
                        alt={githubUser.login}
                        style={{
                          width: "60px",
                          height: "60px",
                          borderRadius: "50%",
                        }}
                      />

                      <div>

                        <h2>
                          @{githubUser.login}
                        </h2>

                        <p>
                          {githubUser.name}
                        </p>

                      </div>

                    </div>

                    <div
                      style={{
                        display: "flex",
                        gap: "10px",
                      }}
                    >

                      <a
                        href={
                          githubUser.profileUrl
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        <button type="button">
                          View GitHub
                        </button>
                      </a>

                      <button
                        type="button"
                        onClick={
                          disconnectGithub
                        }
                        disabled={loading}
                      >
                        {loading
                          ? "Disconnecting..."
                          : "Disconnect"}
                      </button>

                    </div>

                  </div>

                  {/* =================================
                      BIO
                  ================================== */}

                  <div className="dashboard-section">

                    <p>
                      {githubUser.bio ||
                        "No bio available."}
                    </p>

                    <p>
                      Followers:{" "}
                      <strong>
                        {githubUser.followers}
                      </strong>

                      {" Â· "}

                      Following:{" "}
                      <strong>
                        {githubUser.following}
                      </strong>
                    </p>

                  </div>

                  {/* =================================
                      STATS
                  ================================== */}

                  <div className="github-stats">

                    <div className="github-stat">

                      <h3>
                        {githubUser.publicRepos}
                      </h3>

                      <p>
                        Public Repositories
                      </p>

                    </div>

                    <div className="github-stat">

                      <h3>
                        {githubUser.totalStars}
                      </h3>

                      <p>
                        Total Stars
                      </p>

                    </div>

                    <div className="github-stat">

                      <h3>
                        {githubUser.totalForks}
                      </h3>

                      <p>
                        Total Forks
                      </p>

                    </div>

                    <div className="github-stat">

                      <h3>
                        {githubUser.topLanguage ||
                          "N/A"}
                      </h3>

                      <p>
                        Top Language
                      </p>

                    </div>

                  </div>

                  {/* =================================
                      RECENT REPOSITORIES
                  ================================== */}

                  <div
                    className="dashboard-section"
                    style={{
                      marginTop: "25px",
                    }}
                  >

                    <h2>
                      Recent Repositories
                    </h2>

                    <p>
                      Your most recently updated
                      public repositories.
                    </p>

                    {repositories.length ===
                    0 ? (

                      <p>
                        No public repositories
                        found.
                      </p>

                    ) : (

                      <div className="projects-grid">

                        {repositories
                          .slice(0, 6)
                          .map((repo) => (

                            <div
                              className="project-card"
                              key={repo.id}
                            >

                              <div
                                className="project-card-header"
                              >
                                <h2>
                                  {repo.name}
                                </h2>
                              </div>

                              <p>
                                {repo.description ||
                                  "No description available."}
                              </p>

                              <p className="tech-stack">

                                {repo.language ||
                                  "Unknown language"}

                                {" Â· â­ "}

                                {repo.stargazers_count}

                                {" Â· Forks "}

                                {repo.forks_count}

                              </p>

                              <p>
                                Updated{" "}
                                {new Date(
                                  repo.updated_at
                                ).toLocaleDateString()}
                              </p>

                              <a
                                href={
                                  repo.html_url
                                }
                                target="_blank"
                                rel="noreferrer"
                              >
                                <button
                                  type="button"
                                >
                                  View Repository
                                </button>
                              </a>

                            </div>

                          ))}

                      </div>

                    )}

                  </div>

                  {/* =================================
                      ERROR
                  ================================== */}

                  {error && (
                    <p
                      style={{
                        color: "#d64545",
                        marginTop: "15px",
                      }}
                    >
                      {error}
                    </p>
                  )}

                </>
              )}

            </div>
          )}
        </>
      )}

    </div>
  );
}

export default Github;

