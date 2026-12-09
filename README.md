# MediaPrep Studio — Frontend

MediaPrep Studio is a full-stack web application for preparing, optimizing and organizing images for digital publishing, educational materials and social media. Its primary use case is preparing images for digital textbooks on the IZZI platform.

Developed as an individual project for the General Assembly full-stack development course.

## Features

- **Dashboard:** project, original image, processed image and storage statistics.
- **My Projects:** create, edit and delete projects; upload and organize original images; save, download and delete processed versions.
- **Image Profiles:** create, edit, duplicate and delete reusable profiles and manage profile groups. Includes 14 IZZI presets, six Social Media presets and a custom profile group.
- **Image Preparation:** upload or drag and drop an image, select a profile, adjust crop position and zoom, or use Fit mode with a blurred background.
- **Automatic height:** resize proportionally while preserving the original aspect ratio.
- **Export:** JPG, PNG and WebP output, with quality settings for supported formats and warnings before upscaling.
- **Batch processing:** prepare multiple project originals using one profile, review and adjust individual results, save results or download a ZIP archive.
- **Entire Profile Group:** generate multiple profile-specific outputs from one original image.
- **Authentication:** registration, login, logout and separate guest and authenticated workspaces.

Guests can prepare and download images without an account. Persistent projects, image storage and account-specific profiles require authentication.

## Technology Stack

| Technology | Purpose |
| --- | --- |
| React | User interface and application state |
| Vite | Development server and production build |
| JavaScript and CSS | Application logic and styling |
| React Easy Crop | Interactive crop positioning and zoom |
| HTML Canvas API | Client-side image resizing and export |
| JSZip | ZIP archive generation |
| Lucide React | Interface icons |
| Fetch API | Communication with the Flask REST API |
| ESLint | Static code checks |

The companion backend uses Flask, PostgreSQL, SQLAlchemy, JWT authentication and Pillow for server-side image validation.

## Repositories

- [Frontend](https://github.com/proticsasa-pixel/mediaprep-studio-frontend)
- [Backend](https://github.com/proticsasa-pixel/mediaprep-studio-backend)

## Local Setup

### Prerequisites

- Git
- Node.js and npm compatible with the project's Vite version (tested with Node.js 26.10.0 and npm 11.19.1)
- The companion Flask backend and PostgreSQL database for authenticated features

### 1. Clone and install

```bash
git clone https://github.com/proticsasa-pixel/mediaprep-studio-frontend.git
cd mediaprep-studio-frontend
npm install
```

### 2. Configure the API

The frontend defaults to `http://127.0.0.1:5000/api`.

To override this address, create a `.env.local` file in the frontend root:

```dotenv
VITE_API_URL=http://127.0.0.1:5000/api
```

Do not place passwords, database credentials or JWT signing secrets in frontend environment variables. Vite exposes client-side environment variables to the browser.

### 3. Start the backend

Follow the setup instructions in the companion backend repository, configure PostgreSQL, apply database migrations and start Flask on port 5000.

### 4. Start the frontend

```bash
npm run dev
```

Open `http://localhost:5173`. Use this origin with the current local backend CORS configuration.

## Available Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run lint` | Run ESLint |
| `npm run build` | Generate the production build in `dist/` |
| `npm run preview` | Preview the production build locally |

The preview server may require a corresponding backend CORS configuration change for authenticated API requests.

## Architecture

```text
React interface
    |-- Canvas / React Easy Crop --> Prepared image
    |-- JSZip --------------------> ZIP download
    |
    +-- REST API (JWT) --> Flask --> PostgreSQL (metadata)
                              +--> Local filesystem (image files)
```

Image processing takes place in the browser. The backend validates uploaded images, enforces resource ownership and persists project metadata and image files. Original images are preserved separately from processed versions.

The frontend stores the access token in sessionStorage and sends it in the Authorization header for protected requests. Protected images are retrieved through authenticated requests rather than embedding tokens in image URLs. The backend enforces authorization independently of frontend interface restrictions.

## Project Structure

```text
frontend/
├── docs/
│   └── PROJECT_STATUS.md
├── src/
│   ├── App.jsx       # Main application and workspace logic
│   ├── App.css       # Application styling
│   └── api.js        # Centralized REST API client
├── package.json
└── README.md
```

## Suggested Demo Workflow

1. Open Image Preparation as a guest and prepare an image using an IZZI profile.
2. Adjust the crop and download the result.
3. Register or log in to access persistent projects.
4. Create a project and upload original images.
5. Prepare an original using a selected profile and save the processed version.
6. Process an entire profile group or batch of originals and review the results.
7. Refresh the browser to demonstrate persistence.

## Testing and Current Status

The integrated application has passed prioritized manual local tests covering authentication, project and profile CRUD, image uploads, Crop/Fit processing, automatic height, group and batch processing, ZIP export, persistence and selected cross-account authorization checks.

The final frontend application checkpoint (`496607d`, December 9, 2026) passed ESLint and the Vite production build. The course demonstration is planned on localhost with instructor approval.

## Known Limitations and Future Work

- Testing is primarily manual; exhaustive automated regression, accessibility and security testing are not complete.
- The current application uses local backend filesystem storage. Production hosting and persistent production storage have not been configured.
- Access tokens expire after 60 minutes; automatic token refresh is not implemented.
- Batch partial-failure and retry behavior requires additional verification.
- Settings includes planned functionality that is not part of the current MVP.
- IZZI dimensions follow the supplied specification; JPG quality 85 is an agreed application default rather than an official format requirement.

See [PROJECT_STATUS.md](docs/PROJECT_STATUS.md) for development milestones, testing notes and remaining work.
