# NewsDisplay

A web-based image slideshow application with offline support, built with Rust/Rocket backend and vanilla JavaScript frontend.

## Features

- **Automated Image Management**: Automatically organizes and displays images from three sources:
  - Permanent images (immer directory)
  - Date-based images (MM-DD format)
  - Weekly images (KW-## format)
- **Offline Support**: Service Worker enables offline functionality with intelligent caching
- **Network Sync**: Periodic synchronization with server for image updates
- **Fullscreen Display**: Click anywhere to enter fullscreen mode
- **Docker Containerized**: Includes Docker Compose setup with Samba file sharing

## Project Structure

```
NewsDisplay/
├── src/
│   └── main.rs              # Rust/Rocket backend
├── www/
│   ├── index.html           # Main HTML file
│   ├── script.js            # Frontend logic
│   ├── favicon.ico          # Website icon
│   └── serviceworker.js     # Service Worker for offline support 
├── config.json              # Configuration file for update and slideshow Interval
├── Dockerfile               # Multi-stage Docker build
├── docker-compose.yaml      # Docker Compose configuration
├── Rocket.toml              # Rocket framework config
└── Cargo.toml               # Rust dependencies
```

## Configuration

Edit `config.json` to customize behavior:

```json
{
    "slideshow_interval": 10000,    // Milliseconds between image transitions
    "sync_interval": 6000           // Milliseconds between server syncs
}
```

## Image Organization

Place images in the `./images/` directory using these subdirectories:

- `./images/immer/` - Always displayed images
- `./images/MM-DD/` - Date-specific images (e.g., 12-25 for Christmas)
- `./images/kw-##/` - Week-specific images (e.g., kw-01 for week 1)

## API Endpoints

- `GET /image_names` - Returns list of all available images
- `GET /config` - Returns current configuration
- `GET /img/*` - Serves image files
- `GET /` - Serves the web interface

## Deployment

### Using Docker Compose

```bash
docker-compose up -d --build
```

This starts:
- **Main app**: Running on port 8000
- **Samba share**: File sharing on ports 139/445
  - Configure accsess in docker-compose.yaml

## Network Configuration

Configure network interface in `Rocket.toml`:

```toml
[global]
address = "0.0.0.0"  # Accessible from any interface
```

## Service Worker

The application includes a Service Worker for offline caching:
- Caches essential files on install
- Network-first strategy for fetches
- Fallback to cached content when offline

