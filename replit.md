# Receipt Tracker PWA - Architecture Guide

## Overview

This is a Progressive Web App (PWA) for iPhone-friendly receipt management. Users can capture receipt photos, which are processed using OpenAI Vision API for OCR and data extraction, then automatically organized into weekly Excel workbooks. The application features Google OAuth authentication, cloud storage integration, and offline-capable PWA functionality.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes

**August 4, 2025 - Complete Authentication System Overhaul & Admin Portal**
- ✅ **Complete authentication rewrite**: Removed hardcoded TB/123456 credentials from homepage
- ✅ **Email-based user registration**: Users register with email address as username + password
- ✅ **Admin web portal**: Complete admin dashboard for viewing user logins and managing all receipts
- ✅ **User role system**: Users can be assigned "user" or "admin" roles with different access levels
- ✅ **Secure password hashing**: Implemented bcrypt for password security with proper salting
- ✅ **Session-based authentication**: Persistent login sessions with secure cookie management
- ✅ **Database schema migration**: Added password_hash, role, and last_login_at fields to users table
- ✅ **Admin user management**: View all registered users with login history and account creation dates
- ✅ **Cross-user receipt access**: Admins can view and manage receipts from all users in system
- ✅ **Professional login interface**: Modern glassmorphic design with email validation and toggle views
- ✅ **Logout functionality**: Proper session cleanup and redirection throughout the application
- ✅ **Homepage redesign**: Professional "Expenses" branding with "Smart Receipt Management" tagline
- ✅ **Cache clearing**: Forced browser cache refresh to show updated design immediately
- ✅ **Demo credentials**: Admin login details displayed for easy testing (admin@expenses.com / admin123)
- ✅ **User data cleanup**: Removed corrupted user accounts and fixed admin authentication
- ✅ **Fresh account creation**: Cleared tommobevan@gmail.com for new registration

**August 4, 2025 - Enhanced Bulk Operations & Duplicate Detection**
- ✅ **Unlimited ZIP file support**: Removed 15-file limit, now supports up to 50 files with 200MB capacity
- ✅ **Multi-select interface**: Checkbox selection system for bulk receipt management
- ✅ **Batch delete functionality**: Select multiple receipts and delete them in one operation
- ✅ **Intelligent duplicate detection**: Automatically skips new duplicates during upload
- ✅ **Duplicate cleanup tool**: Removes existing duplicates, keeping first processed version
- ✅ **Enhanced file upload limits**: Multiple upload modal supports up to 50 files
- ✅ **Smart content comparison**: Uses image content analysis for 95% similarity threshold
- ✅ **Workbook auto-update**: Automatically updates Excel workbooks after bulk operations

**August 1, 2025 - Complete App Rebuild with Working Camera & Navigation**
- ✅ **COMPLETE app rebuild from ground up with all functionality**
- ✅ Fixed camera modal with proper capture button and back navigation
- ✅ Working navigation between Stats, Weeks, and Home pages
- ✅ Clean component structure with proper imports and error handling
- ✅ Multiple upload modal with ZIP and PDF support
- ✅ Receipt editing modal with full form functionality
- ✅ Proper file upload handling for images, PDFs, and ZIP archives
- ✅ iOS 26 beta design language with glassmorphism throughout

**July 31, 2025 - Complete iOS 26 Beta Redesign & Google OAuth Removal**
- ✅ **COMPLETE iOS 26 beta redesign with cutting-edge styling**
- ✅ App rebranded from "ReceiptTracker" to "Expenses" throughout
- ✅ Advanced glassmorphism and dynamic materials implementation
- ✅ iOS 26 typography using SF Pro Display font family
- ✅ Enhanced backdrop blur effects and gradient overlays
- ✅ Modern rounded corners (2xl) with sophisticated shadow systems
- ✅ 3D floating action buttons with haptic-style animations
- ✅ **COMPLETE Google OAuth removal from entire codebase**
- ✅ Implemented simple username/password authentication system
- ✅ Created hardcoded login: Username "TB", Password "123456"
- ✅ Updated database schema: removed google_sub, added username field
- ✅ Removed google-auth-library dependency completely
- ✅ Cleaned all Google OAuth routes and auth functions
- ✅ Fixed PDF processing with GraphicsMagick/ImageMagick system dependencies
- ✅ Multiple image upload functionality (up to 20 images)
- ✅ ZIP file upload support with automatic image extraction
- ✅ PDF invoice upload support with automatic conversion to images
- ✅ Receipt deletion functionality with confirmation dialog
- ✅ Session management with secure cookie authentication
- 🔧 Login endpoint: POST /api/auth/login with username/password
- 🔧 Delete endpoint: DELETE /api/receipts/:id with user ownership verification
- 📝 **All Google OAuth legacy code completely removed**
- 📝 **iOS 26 beta design language fully implemented**

## System Architecture

### Full-Stack Monorepo Structure
- **Client**: React + TypeScript + Vite frontend with PWA capabilities
- **Server**: Express.js backend with TypeScript
- **Shared**: Common schemas and types using Drizzle ORM and Zod
- **Database**: PostgreSQL via Neon with Drizzle ORM
- **Build System**: Vite for frontend, esbuild for backend bundling

### Key Architectural Decisions
1. **Monorepo Approach**: Enables code sharing between client/server and simplified deployment
2. **TypeScript Throughout**: Ensures type safety across the entire stack
3. **PWA-First Design**: Provides native app-like experience on mobile devices
4. **API-Driven Architecture**: Clean separation between frontend and backend logic

## Key Components

### Frontend Architecture
- **Framework**: React 18 with functional components and hooks
- **Styling**: Tailwind CSS with shadcn/ui component library
- **State Management**: TanStack Query for server state, React hooks for local state
- **Routing**: Wouter (lightweight React router)
- **PWA Features**: Service worker, manifest.json, offline capabilities
- **Camera Integration**: Native MediaDevices API for receipt capture

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database ORM**: Drizzle with PostgreSQL
- **Authentication**: Simple username/password with session-based auth
- **File Upload**: Multer for multipart form handling
- **API Design**: RESTful endpoints with consistent error handling

### Database Schema
```typescript
// Users table
users: {
  id: uuid (primary key)
  email: string (unique)
  displayName: string
  username: string (unique)
  createdAt: timestamp
}

// Receipts table
receipts: {
  id: uuid (primary key)
  userId: foreign key to users
  isoWeek: string (format: "2024-W03")
  imgUrl: string
  merchant: string
  date: string (ISO format)
  time: string (HH:MM format)
  net: decimal
  vat: decimal
  gross: decimal
  currency: string (default: "GBP")
  category: enum (meals, travel, parking, accommodation, other)
  status: enum (processing, processed, failed)
  createdAt: timestamp
}

// Workbooks table
workbooks: {
  id: uuid (primary key)
  userId: foreign key to users
  isoWeek: string
  fileUrl: string
  createdAt: timestamp
}

// User sessions table
userSessions: {
  id: uuid (primary key)
  userId: foreign key to users
  refreshToken: string
  expiresAt: timestamp
  createdAt: timestamp
}
```

## Data Flow

### Receipt Processing Workflow
1. **User Authentication**: Google OAuth flow with session management
2. **Image Capture**: Camera modal with MediaDevices API integration
3. **File Upload**: Multipart upload to backend via `/api/receipts`
4. **OCR Processing**: Backend calls OpenAI Vision API for data extraction
5. **Data Storage**: Parsed receipt data stored in PostgreSQL
6. **Excel Generation**: Weekly workbooks created/updated using ExcelJS
7. **Cloud Storage**: Images and workbooks stored with signed URLs
8. **UI Updates**: TanStack Query invalidates cache and refreshes views

### API Endpoints
- `POST /api/receipts` - Upload and process single receipt image
- `POST /api/receipts/multiple` - Upload multiple receipt images (up to 20)
- `POST /api/receipts/zip` - Upload ZIP file containing receipt images
- `GET /api/weeks/:isoWeek` - Get receipts for specific ISO week
- `PATCH /api/receipts/:id` - Update receipt data
- `GET /api/workbooks/:isoWeek/download` - Get signed download URL
- `GET/POST /api/auth/*` - Authentication endpoints

## External Dependencies

### Core Dependencies
- **OpenAI API**: GPT-4 Vision for receipt OCR and data extraction
- **Google OAuth**: Authentication and user management
- **Neon Database**: Serverless PostgreSQL hosting
- **Cloud Storage**: File storage with signed URL access (implementation pending)

### Development Dependencies
- **Drizzle Kit**: Database migrations and schema management
- **ESBuild**: Fast TypeScript/JavaScript bundling
- **PostCSS**: CSS processing with autoprefixer
- **Font Awesome**: Icon library for UI components

### PWA Dependencies
- **Service Worker**: Offline functionality and caching
- **Web App Manifest**: Native app installation
- **MediaDevices API**: Camera access for receipt capture

## Deployment Strategy

### Production Build Process
1. **Frontend Build**: Vite builds optimized React bundle to `dist/public`
2. **Backend Build**: ESBuild bundles Express server to `dist/index.js`
3. **Database Migration**: Drizzle pushes schema changes to production DB
4. **Asset Optimization**: Static assets cached with service worker

### Environment Configuration
- **Development**: Local development with hot reload via Vite
- **Production**: Single Node.js server serving both API and static files
- **Database**: Neon PostgreSQL with connection pooling
- **Environment Variables**: DATABASE_URL, Google OAuth credentials, OpenAI API key

### Key Features
- **Mobile-First Design**: Optimized for iPhone Safari and Chrome
- **Offline Capability**: Service worker caches for basic functionality
- **Real-time Updates**: TanStack Query provides optimistic updates
- **Error Handling**: Comprehensive error boundaries and user feedback
- **Security**: Session-based auth, signed URLs, input validation with Zod schemas

The architecture prioritizes developer experience with TypeScript throughout, user experience with PWA features, and maintainability through clean separation of concerns and comprehensive error handling.