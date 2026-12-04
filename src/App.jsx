import { useState } from "react";
import "./App.css";

import {
  LayoutDashboard,
  FolderOpen,
  SlidersHorizontal,
  Settings,
} from "lucide-react";

function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [selectedProfileGroup, setSelectedProfileGroup] = useState(null);
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);
  const [profiles, setProfiles] = useState([]);
  const [editingProfileId, setEditingProfileId] = useState(null);
  const [profileForm, setProfileForm] = useState({
    name: "",
    description: "",
    width: "",
    height: "",
    format: "JPG",
    quality: 85,
  });
  const handleProfileChange = (event) => {
    const { name, value } = event.target;

    setProfileForm((previousForm) => ({
      ...previousForm,
      [name]: value,
    }));
  };

  const handleCreateProfile = () => {
    if (!profileForm.name.trim()) {
      alert("Please enter a profile name.");
      return;
    }

    if (
      !profileForm.width ||
      !profileForm.height ||
      Number(profileForm.width) <= 0 ||
      Number(profileForm.height) <= 0
    ) {
      alert("Please enter valid image dimensions.");
      return;
    }

    if (editingProfileId !== null) {
      setProfiles((previousProfiles) =>
        previousProfiles.map((profile) =>
          profile.id === editingProfileId
            ? {
                ...profile,
                name: profileForm.name,
                description: profileForm.description,
                width: Number(profileForm.width),
                height: Number(profileForm.height),
                format: profileForm.format,
                quality: Number(profileForm.quality),
              }
            : profile,
        ),
      );
    } else {
      const newProfile = {
        id: Date.now(),
        group: selectedProfileGroup,
        name: profileForm.name,
        description: profileForm.description,
        width: Number(profileForm.width),
        height: Number(profileForm.height),
        format: profileForm.format,
        quality: Number(profileForm.quality),
      };

      setProfiles((previousProfiles) => [...previousProfiles, newProfile]);
    }

    setProfileForm({
      name: "",
      description: "",
      width: "",
      height: "",
      format: "JPG",
      quality: 85,
    });

    setEditingProfileId(null);
    setIsCreatingProfile(false);
  };

  const handleEditProfile = (profile) => {
    setProfileForm({
      name: profile.name,
      description: profile.description,
      width: String(profile.width),
      height: String(profile.height),
      format: profile.format,
      quality: profile.quality,
    });

    setEditingProfileId(profile.id);
    setIsCreatingProfile(true);
  };

  const handleCancelProfileForm = () => {
    setProfileForm({
      name: "",
      description: "",
      width: "",
      height: "",
      format: "JPG",
      quality: 85,
    });

    setEditingProfileId(null);
    setIsCreatingProfile(false);
  };

  const handleDeleteProfile = (profileId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this profile?",
    );

    if (!confirmed) {
      return;
    }

    setProfiles((previousProfiles) =>
      previousProfiles.filter((profile) => profile.id !== profileId),
    );
  };

  return (
    <div className="app-layout">
      {/* Lijeva navigacija */}
      <aside className="sidebar">
        <div className="brand">
          <h2>MediaPrep</h2>
          <span>STUDIO</span>
        </div>

        <nav className="navigation">
          <a
            href="#"
            className={`nav-link ${activePage === "dashboard" ? "active" : ""}`}
            onClick={(event) => {
              event.preventDefault();
              setActivePage("dashboard");
            }}
          >
            <LayoutDashboard size={19} strokeWidth={1.8} />
            <span>Dashboard</span>
          </a>

          <a
            href="#"
            className={`nav-link ${activePage === "projects" ? "active" : ""}`}
            onClick={(event) => {
              event.preventDefault();
              setActivePage("projects");
            }}
          >
            <FolderOpen size={19} strokeWidth={1.8} />
            <span>My Projects</span>
          </a>

          <a
            href="#"
            className={`nav-link ${activePage === "profiles" ? "active" : ""}`}
            onClick={(event) => {
              event.preventDefault();
              setActivePage("profiles");
            }}
          >
            <SlidersHorizontal size={19} strokeWidth={1.8} />
            <span>Image Profiles</span>
          </a>
        </nav>

        <div className="sidebar-bottom">
          <a href="#" className="nav-link">
            <Settings size={19} strokeWidth={1.8} />
            <span>Settings</span>
          </a>

          <div className="sidebar-divider"></div>

          <div className="sidebar-user">
            <div className="sidebar-avatar">SP</div>

            <div className="sidebar-user-info">
              <strong>My Account</strong>
              <small>Workspace owner</small>
            </div>
          </div>

          <div className="sidebar-version">MediaPrep Studio · Version 1.0</div>
        </div>
      </aside>

      {/* Glavni dio aplikacije */}
      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / Dashboard</span>
          </div>

          <div className="user-profile">
            <span>My Account</span>
            <div className="avatar">SP</div>
          </div>
        </header>

        {activePage === "dashboard" && (
          <section className="dashboard">
            <div className="welcome-section">
              <div>
                <h1>Welcome to MediaPrep Studio</h1>
                <p>Prepare, organize and optimize your images.</p>
              </div>

              <button className="primary-button">+ New Project</button>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon">▣</div>
                <div className="stat-label">Total Projects</div>
                <div className="stat-value">12</div>
                <div className="stat-note">Projects created</div>
              </div>

              <div className="stat-card">
                <div className="stat-icon">▧</div>
                <div className="stat-label">Total Images</div>
                <div className="stat-value">248</div>
                <div className="stat-note">Images uploaded</div>
              </div>

              <div className="stat-card">
                <div className="stat-icon">✓</div>
                <div className="stat-label">Processed Images</div>
                <div className="stat-value">186</div>
                <div className="stat-note">Successfully processed</div>
              </div>

              <div className="stat-card">
                <div className="stat-icon">▤</div>
                <div className="stat-label">Storage Used</div>
                <div className="stat-value">1.8 GB</div>
                <div className="stat-note">Total storage</div>
              </div>
            </div>

            <div className="section-heading">
              <div>
                <h2>Recent Projects</h2>
                <p className="section-description">
                  Your latest image preparation projects
                </p>
              </div>
              <span>3 projects</span>
            </div>

            <div className="projects-grid">
              <article className="project-card">
                <div className="project-image">
                  <img
                    src="https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=700"
                    alt="Landscape photograph"
                  />
                  <span className="project-format">WEBP</span>
                </div>
                <div className="project-info">
                  <h3>Nature Collection</h3>
                  <p>Landscape photography</p>
                  <div className="project-meta">
                    <span>12 images</span>
                    <span>Edited recently</span>
                  </div>
                </div>
              </article>

              <article className="project-card">
                <div className="project-image">
                  <img
                    src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=700"
                    alt="Modern office interior"
                  />
                  <span className="project-format">JPG</span>
                </div>
                <div className="project-info">
                  <h3>Office Materials</h3>
                  <p>Website and presentation images</p>
                  <div className="project-meta">
                    <span>8 images</span>
                    <span>Edited yesterday</span>
                  </div>
                </div>
              </article>

              <article className="project-card">
                <div className="project-image">
                  <img
                    src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=700"
                    alt="Fashion clothing collection"
                  />
                  <span className="project-format">WEBP</span>
                </div>
                <div className="project-info">
                  <h3>Product Gallery</h3>
                  <p>Product and catalogue images</p>
                  <div className="project-meta">
                    <span>24 images</span>
                    <span>Edited 2 days ago</span>
                  </div>
                </div>
              </article>
            </div>

            <div className="empty-state">
              <div className="empty-icon">▧</div>
              <h3>No projects yet</h3>
              <p>
                Create your first project to start preparing and organizing your
                images.
              </p>
              <button className="primary-button">
                Create your first project
              </button>
            </div>
          </section>
        )}

        {activePage === "projects" && (
          <section className="dashboard">
            <div className="welcome-section">
              <div>
                <h1>My Projects</h1>
                <p>Manage and organize your image preparation projects.</p>
              </div>

              <button className="primary-button">+ New Project</button>
            </div>

            <div className="section-heading">
              <div>
                <h2>All Projects</h2>
                <p className="section-description">
                  Your image preparation workspaces
                </p>
              </div>

              <span>3 projects</span>
            </div>
            <div className="projects-grid">
              <article className="project-card">
                <div className="project-image">
                  <img
                    src="https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=700"
                    alt="Landscape photograph"
                  />
                  <span className="project-format">IZZI</span>
                </div>

                <div className="project-info">
                  <h3>Biology – Cell Structure</h3>
                  <p>Educational textbook materials</p>

                  <div className="project-meta">
                    <span>12 images</span>
                    <span>Demo project</span>
                  </div>
                </div>
              </article>

              <article className="project-card">
                <div className="project-image">
                  <img
                    src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=700"
                    alt="Modern workspace"
                  />
                  <span className="project-format">IZZI</span>
                </div>

                <div className="project-info">
                  <h3>English – Grade 7</h3>
                  <p>Digital textbook materials</p>

                  <div className="project-meta">
                    <span>8 images</span>
                    <span>Demo project</span>
                  </div>
                </div>
              </article>

              <article className="project-card">
                <div className="project-image">
                  <img
                    src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=700"
                    alt="Product and fashion collection"
                  />
                  <span className="project-format">IZZI</span>
                </div>

                <div className="project-info">
                  <h3>History – Ancient World</h3>
                  <p>Illustrations and photographs</p>

                  <div className="project-meta">
                    <span>24 images</span>
                    <span>Demo project</span>
                  </div>
                </div>
              </article>
            </div>
          </section>
        )}
        {activePage === "profiles" && (
          <section className="dashboard">
            <div className="welcome-section">
              <div>
                <h1>Image Profiles</h1>
                <p>
                  Organize image profiles for IZZI, social media and your own
                  projects.
                </p>
              </div>

              <button className="primary-button">+ New Profile</button>
            </div>

            <div className="section-heading">
              <div>
                <h2>Profile Groups</h2>
                <p className="section-description">
                  Manage image dimensions, formats and quality settings.
                </p>
              </div>

              <span>0 profiles</span>
            </div>

            {selectedProfileGroup === null ? (
              <div className="profile-groups">
                <div
                  className="profile-group"
                  onClick={() => setSelectedProfileGroup("IZZI")}
                >
                  <div className="profile-group-icon">
                    <SlidersHorizontal size={24} />
                  </div>
                  <div>
                    <h3>IZZI</h3>
                    <p>Image profiles for the IZZI platform.</p>
                    <span>
                      {
                        profiles.filter((profile) => profile.group === "IZZI")
                          .length
                      }{" "}
                      profiles
                    </span>
                  </div>
                </div>

                <div
                  className="profile-group"
                  onClick={() => setSelectedProfileGroup("Social Media")}
                >
                  <div className="profile-group-icon">
                    <SlidersHorizontal size={24} />
                  </div>
                  <div>
                    <h3>Social Media</h3>
                    <p>Profiles for Instagram, Facebook, LinkedIn and more.</p>
                    <span>
                      {
                        profiles.filter(
                          (profile) => profile.group === "Social Media",
                        ).length
                      }{" "}
                      profiles
                    </span>
                  </div>
                </div>

                <div
                  className="profile-group"
                  onClick={() => setSelectedProfileGroup("My Custom Profiles")}
                >
                  <div className="profile-group-icon">
                    <SlidersHorizontal size={24} />
                  </div>
                  <div>
                    <h3>My Custom Profiles</h3>
                    <p>Create and manage your own image specifications.</p>
                    <span>
                      {
                        profiles.filter(
                          (profile) => profile.group === "My Custom Profiles",
                        ).length
                      }{" "}
                      profiles
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="profile-group-view">
                {isCreatingProfile ? (
                  <div>
                    <div className="welcome-section">
                      <div>
                        <h1>
                          {editingProfileId !== null
                            ? "Edit Image Profile"
                            : "New Image Profile"}
                        </h1>
                        <p>Create a new profile for {selectedProfileGroup}.</p>
                        <div className="profile-form">
                          <div className="form-group">
                            <label htmlFor="profile-name">Profile Name</label>
                            <input
                              id="profile-name"
                              type="text"
                              name="name"
                              value={profileForm.name}
                              onChange={handleProfileChange}
                              placeholder="e.g. Biology Chapter Images"
                            />
                          </div>

                          <div className="form-group">
                            <label htmlFor="profile-description">
                              Description
                            </label>
                            <textarea
                              id="profile-description"
                              name="description"
                              value={profileForm.description}
                              onChange={handleProfileChange}
                              placeholder="Describe what this profile is used for..."
                              rows="3"
                            />
                          </div>

                          <div className="dimensions-row">
                            <div className="form-group">
                              <label htmlFor="profile-width">Width (px)</label>
                              <input
                                id="profile-width"
                                type="number"
                                name="width"
                                min="1"
                                value={profileForm.width}
                                onChange={handleProfileChange}
                                placeholder="e.g. 1200"
                              />
                            </div>

                            <div className="form-group">
                              <label htmlFor="profile-height">
                                Height (px)
                              </label>
                              <input
                                id="profile-height"
                                type="number"
                                name="height"
                                min="1"
                                value={profileForm.height}
                                onChange={handleProfileChange}
                                placeholder="e.g. 800"
                              />
                            </div>
                          </div>

                          <div className="form-group">
                            <label htmlFor="profile-format">Image Format</label>
                            <select
                              id="profile-format"
                              name="format"
                              value={profileForm.format}
                              onChange={handleProfileChange}
                            >
                              <option value="JPG">JPG</option>
                              <option value="PNG">PNG</option>
                              <option value="WebP">WebP</option>
                            </select>
                          </div>

                          <div className="form-group">
                            <label htmlFor="profile-quality">
                              Image Quality: {profileForm.quality}%
                            </label>
                            <input
                              id="profile-quality"
                              type="range"
                              name="quality"
                              min="1"
                              max="100"
                              value={profileForm.quality}
                              onChange={handleProfileChange}
                            />
                          </div>
                          <div className="form-actions">
                            <button
                              className="primary-button"
                              type="button"
                              onClick={handleCreateProfile}
                            >
                              {editingProfileId !== null
                                ? "Save Changes"
                                : "Create Profile"}
                            </button>

                            <button
                              className="secondary-button"
                              type="button"
                              onClick={handleCancelProfileForm}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      className="secondary-button"
                      onClick={handleCancelProfileForm}
                    >
                      ← Back to Profiles
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="welcome-section">
                      <div>
                        <h1>{selectedProfileGroup}</h1>
                        <p>
                          Create, manage and organize image preparation
                          profiles.
                        </p>
                      </div>

                      <button
                        className="primary-button"
                        onClick={() => setIsCreatingProfile(true)}
                      >
                        + New Profile
                      </button>
                    </div>

                    <button
                      className="secondary-button"
                      onClick={() => setSelectedProfileGroup(null)}
                    >
                      ← Back to Profile Groups
                    </button>

                    <div className="section-heading">
                      <div>
                        <h2>Available Profiles</h2>
                        <p className="section-description">
                          Your saved image specifications will appear here.
                        </p>
                      </div>
                      <span>
                        {
                          profiles.filter(
                            (profile) => profile.group === selectedProfileGroup,
                          ).length
                        }{" "}
                        profiles
                      </span>
                    </div>

                    {profiles.filter(
                      (profile) => profile.group === selectedProfileGroup,
                    ).length === 0 ? (
                      <div className="empty-state">
                        <h3>No profiles yet</h3>
                        <p>Create your first image profile to get started.</p>
                      </div>
                    ) : (
                      <div className="profile-list">
                        {profiles
                          .filter(
                            (profile) => profile.group === selectedProfileGroup,
                          )
                          .map((profile) => (
                            <div className="profile-card" key={profile.id}>
                              <h3>{profile.name}</h3>
                              <p>{profile.description}</p>
                              <p>
                                {profile.width} × {profile.height} px
                              </p>
                              <p>
                                {profile.format} · Quality: {profile.quality}%
                              </p>

                              <div className="profile-card-actions">
                                <button
                                  className="secondary-button"
                                  type="button"
                                  onClick={() => handleEditProfile(profile)}
                                >
                                  Edit
                                </button>

                                <button
                                  className="secondary-button"
                                  type="button"
                                  onClick={() =>
                                    handleDeleteProfile(profile.id)
                                  }
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
