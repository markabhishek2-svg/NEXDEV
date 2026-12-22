import { useEffect, useState } from "react";
import { supabase } from "../auth/supabase";
import { useAuth } from "../auth/AuthContext";

function Notes() {
  const { user } = useAuth();

  const [notes, setNotes] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    title: "",
    content: "",
  });

  /* =========================================
     LOAD NOTES
  ========================================= */

  useEffect(() => {
    if (!user) return;

    fetchNotes();
  }, [user]);

  const fetchNotes = async () => {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Could not load notes:", error);
      setError(error.message);
      setLoading(false);
      return;
    }

    setNotes(data || []);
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
      content: "",
    });

    setEditingNoteId(null);
    setShowForm(false);
  };

  /* =========================================
     CREATE NOTE
  ========================================= */

  const addNote = async (e) => {
    e.preventDefault();

    setError("");

    if (
      !form.title.trim() ||
      !form.content.trim()
    ) {
      alert("Please enter a title and note.");
      return;
    }

    if (!user) {
      setError("You must be logged in to create a note.");
      return;
    }

    const newNote = {
      user_id: user.id,
      title: form.title.trim(),
      content: form.content.trim(),
    };

    const { data, error } = await supabase
      .from("notes")
      .insert([newNote])
      .select()
      .single();

    if (error) {
      console.error("Could not create note:", error);
      setError(error.message);
      return;
    }

    setNotes((currentNotes) => [
      data,
      ...currentNotes,
    ]);

    /* =========================================
       LOG NOTE CREATED
    ========================================= */

    

    resetForm();
  };

  /* =========================================
     START EDITING
  ========================================= */

  const startEditing = (note) => {
    setForm({
      title: note.title,
      content: note.content,
    });

    setEditingNoteId(note.id);
    setShowForm(true);
  };

  /* =========================================
     UPDATE NOTE
  ========================================= */

  const updateNote = async (e) => {
    e.preventDefault();

    setError("");

    if (
      !form.title.trim() ||
      !form.content.trim()
    ) {
      alert("Please enter a title and note.");
      return;
    }

    /* Find the existing note before updating */
    const existingNote = notes.find(
      (note) => note.id === editingNoteId
    );

    if (!existingNote) {
      setError("Note not found.");
      return;
    }

    const updatedNote = {
      title: form.title.trim(),
      content: form.content.trim(),
    };

    const { data, error } = await supabase
      .from("notes")
      .update(updatedNote)
      .eq("id", editingNoteId)
      .select()
      .single();

    if (error) {
      console.error("Could not update note:", error);
      setError(error.message);
      return;
    }

    setNotes((currentNotes) =>
      currentNotes.map((note) =>
        note.id === editingNoteId
          ? data
          : note
      )
    );

    /* =========================================
       LOG NOTE UPDATED
    ========================================= */

    

    resetForm();
  };

  /* =========================================
     DELETE NOTE
  ========================================= */

  const deleteNote = async (id) => {
    setError("");

    /* Find note before deleting it */
    const noteToDelete = notes.find(
      (note) => note.id === id
    );

    if (!noteToDelete) {
      setError("Note not found.");
      return;
    }

    const { error } = await supabase
      .from("notes")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Could not delete note:", error);
      setError(error.message);
      return;
    }

    setNotes((currentNotes) =>
      currentNotes.filter(
        (note) => note.id !== id
      )
    );

    /* =========================================
       LOG NOTE DELETED
    ========================================= */

    
  };

  /* =========================================
     LOADING
  ========================================= */

  if (loading) {
    return (
      <div className="notes-page">

        <div className="page-header">

          <div>
            <h1>Notes</h1>

            <p>
              Loading your notes...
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
    <div className="notes-page">

      {/* HEADER */}

      <div className="page-header">

        <div>

          <h1>
            Notes
          </h1>

          <p>
            Keep your development ideas,
            reminders and notes here.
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
            : "+ New Note"}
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
          className="note-form"
          onSubmit={
            editingNoteId !== null
              ? updateNote
              : addNote
          }
        >

          <h2>
            {editingNoteId !== null
              ? "Edit Note"
              : "Create Note"}
          </h2>

          <input
            type="text"
            name="title"
            placeholder="Note title"
            value={form.title}
            onChange={handleChange}
          />

          <textarea
            name="content"
            placeholder="Write your note..."
            value={form.content}
            onChange={handleChange}
          />

          <button type="submit">
            {editingNoteId !== null
              ? "Update Note"
              : "Create Note"}
          </button>

        </form>

      )}

      {/* NOTES */}

      <div className="notes-grid">

        {notes.length === 0 ? (

          <div className="note-card">

            <h2>
              No notes yet
            </h2>

            <p>
              Create your first note above.
            </p>

          </div>

        ) : (

          notes.map((note) => (

            <div
              className="note-card"
              key={note.id}
            >

              {/* NOTE HEADER */}

              <div className="note-header">

                <h2>
                  {note.title}
                </h2>

              </div>

              {/* NOTE CONTENT */}

              <p>
                {note.content}
              </p>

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
                    startEditing(note)
                  }
                >
                  Edit
                </button>

                <button
                  type="button"
                  className="delete-note"
                  onClick={() =>
                    deleteNote(note.id)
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

export default Notes;
