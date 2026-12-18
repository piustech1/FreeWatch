# MunoWatch Server API Specification & Integration Guide

> **Document Type:** Production API Specification & Developer Guide  
> **Target Version:** v1.0.0 (High-Speed Edge & Serverless Architecture)  
> **Maintainer:** FreeWatch Platform Team  
> **Integrity Verification:** MD5 Checksum recorded in companion `.md5` file and header.

---

## 1. Overview & Architecture

The **MunoWatch Server API** is an edge-optimized, resilient middleware and proxy service engineered for streaming Luganda-dubbed cinema, series, and television content. It abstracts the raw upstream MunoWatch infrastructure, normalizes corrupt or unstructured video metadata, and serves a catalog of **7,122+ titles** sorted chronologically from newest release to oldest release.

### High-Level Architecture Topology

```
   ┌─────────────────────────────────────────────────────────────┐
   │            Clients (Web / Android / Android TV / iOS)       │
   └───────────────┬───────────────────────────────┬─────────────┘
                   │                               │
                   ▼ (Primary: High Speed / Edge)  ▼ (Direct Upstream Failover)
     ┌───────────────────────────────┐   ┌─────────────────────────────┐
     │  FreeWatch Serverless API     │   │  Upstream MunoWatch Studio  │
     │  https://freewatchug.online   │   │  https://mumowatch.ai.studio│
     └───────────────┬───────────────┘   └─────────────────────────────┘
                     │
       ┌─────────────┴─────────────┐
       ▼                           ▼
┌──────────────┐          ┌───────────────────────────────────┐
│ Edge Memory  │          │ Firebase Realtime Database (RTDB) │
│ In-Memory Map│          │ /munowatch/catalog                │
│ & 5-min TTL  │          │ /munowatch/series                 │
└──────────────┘          └───────────────────────────────────┘
```

### Base URLs

| Environment | Base URL | Usage |
| :--- | :--- | :--- |
| **Production Edge Gateway** | `https://freewatchug.online/api/v1` | Recommended primary endpoint for all production apps |
| **Upstream Primary** | `https://mumowatch.ai.studio` | Direct origin server (subject to rate-limits/CORS) |
| **Upstream Fallback** | `https://munowatch.ai.studio` | Secondary origin fallback |
| **Firebase RTDB Mirror** | `https://freewatch-a0bc7-default-rtdb.firebaseio.com/munowatch` | Distributed high-availability backup storage |

---

## 2. Global Headers & CORS Configuration

Every endpoint automatically returns the following cross-origin and edge caching headers:

```http
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, OPTIONS, PATCH, DELETE, POST, PUT
Access-Control-Allow-Headers: X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version
Access-Control-Allow-Credentials: true
Cache-Control: public, s-maxage=300, stale-while-revalidate=600
```

All `OPTIONS` pre-flight requests immediately return `HTTP 200 OK`.

---

## 3. Data Normalization & Cleaning Pipeline

Raw upstream movie records contain typos, embedded VJ tags in titles, non-SSL video links, and detached series episodes. The service automatically runs all incoming records through the following normalization pipeline before delivery:

### 3.1. Newly-to-Oldy Sorting Algorithm
Upstream movies are indexed across numerical IDs up to `67492`. The API maintains an index of 7,122 verified IDs, sorted strictly descending:
$$\text{Order} = \text{ID}_{N} > \text{ID}_{N-1} > \dots > \text{ID}_{0}$$
This guarantees that users always receive the newest releases at page 1.

### 3.2. Title & VJ Name Separation (`extractTitleAndVj`)
Raw titles like `"AVENGERS DOOMSDAY VJ JUNIOR"` or `"DEADPOOL VJ.EMMY"` are automatically parsed:
- **Regex:** `/\b(VJ\s+[A-Za-z0-9\-]+|VJ\.[A-Za-z0-9\-]+)\b/i`
- Extracted Title: `Deadpool`
- Extracted VJ: `VJ Emmy` (standardized with capital `VJ ` prefix)
- Fallback VJ: If missing, defaults to `"Luganda Dubbed"`

### 3.3. Video Stream Sanitization (`sanitizeStreamUrl`)
To protect mobile and web clients from playback errors and mixed-content blocking:
1. Replaces insecure `http://` with `https://` on known CDN hostnames (`b-cdn.net`, `r2.dev`, `pearlpix`, `munotech`, `munotek`).
2. Encodes unescaped whitespace characters into `%20`.
3. Discards invalid dummy URLs (e.g., URLs containing `..mp4`, `..m3u8`, or non-HTTP values).

### 3.4. Series Clustering (`groupSeriesBatch`)
Standalone episode records (e.g., `Mirzapur 1`, `Mirzapur 2`, `Squid Game S02 Ep01`) are automatically detected via:
- Regex: `/^(.*?)(?:\s+(?:season\s*\d+|s\d{1,2}|ep(?:isode)?\s*\d+|part\s*\d+))$/i`
- Trailing number threshold: Numbers $> 4$ (e.g., `Omuzigo 12`)
- Multi-episode array presence or `series_code` matching.
These are grouped into a single parent Series card with an `episodes` array, preventing catalog clutter.

### 3.5. Category Auto-Mapping (`mapMunoCategoryId`)
Maps raw numerical category IDs and title keywords to standard genres:
- `1`, `5` $\rightarrow$ `Action`
- `2`, `9` $\rightarrow$ `Sci-Fi`
- `14`, `10` $\rightarrow$ `Horror`
- `15`, `8` $\rightarrow$ `Drama`
- `3` $\rightarrow$ `Romance`
- `16` $\rightarrow$ `Animation`
- `20` $\rightarrow$ `Family`
- `27` $\rightarrow$ `Comedy`

---

## 4. Endpoints Reference

### 4.1. `GET /api/v1/dashboard`
Returns a unified payload designed to populate an entire Netflix/Prime-style home screen in a single request.

* **URL:** `https://freewatchug.online/api/v1/dashboard`
* **Method:** `GET`
* **Cache:** Edge cached for 5 minutes (`s-maxage=300`)
* **Response Format:**
```json
{
  "success": true,
  "data": {
    "featured": {
      "id": 67406,
      "title": "Spider-Man: Beyond the Multiverse",
      "vj": "VJ Junior",
      "category": "Sci-Fi",
      "genres": ["Sci-Fi", "Luganda Dubbed"],
      "poster": "https://apposters.b-cdn.net/...",
      "backdrop": "https://apposters.b-cdn.net/...",
      "overview": "Official Luganda translated cinema release...",
      "rating": "8.9",
      "vote_average": 8.9,
      "runtime": "02h 10m",
      "duration": "02h 10m",
      "year": "2025",
      "isTv": false,
      "is_series": false,
      "streamUrl": "https://pearlpix-cdn.b-cdn.net/...",
      "episodes": []
    },
    "vjs": [
      {
        "name": "VJ Junior",
        "count": 1420,
        "avatar": "/vjs/vj junior.png"
      },
      {
        "name": "VJ Emmy",
        "count": 980,
        "avatar": "/vjs/vj emmy.png"
      },
      {
        "name": "VJ Jingo",
        "count": 750,
        "avatar": "/vjs/vj jingo.jpg"
      }
    ],
    "latest": [ /* 30 newest items, sorted ID desc */ ],
    "continueWatching": [ /* 10 widescreen items with simulated progress */ ],
    "categories": {
      "Action": [ /* 20 Action titles */ ],
      "Sci-Fi": [ /* 20 Sci-Fi titles */ ],
      "Romance": [ /* 20 Romance titles */ ],
      "Horror": [ /* 20 Horror titles */ ],
      "Drama": [ /* 20 Drama titles */ ],
      "Animation": [ /* 20 Animation titles */ ],
      "Series": [ /* 20 Clustered Series titles */ ]
    },
    "totalMovies": 7122,
    "algorithm": "munowatch_newly_to_oldy",
    "timestamp": 1731575640000
  }
}
```

---

### 4.2. `GET /api/v1/movies`
Paginated catalog retrieval with filtering by VJ, category, search term, and page limit.

* **URL:** `https://freewatchug.online/api/v1/movies`
* **Method:** `GET`
* **Query Parameters:**

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `page` | `integer` | `1` | Page number (1-indexed) |
| `limit` | `integer` | `40` | Number of items per page (Max: `100`) |
| `vj` | `string` | `null` | Filter by VJ name (e.g. `Junior`, `Emmy`, `Jingo`, `Ulio`) |
| `category` | `string` | `null` | Filter by category (e.g. `Action`, `Series`, `Horror`, `Sci-Fi`) |
| `q` or `search` | `string` | `null` | Full-text search across titles, VJs, and categories |
| `sort` | `string` | `newest` | Sort order (strictly `newest` supported) |

* **Example Request:**
```http
GET https://freewatchug.online/api/v1/movies?page=1&limit=20&vj=Junior&category=Action
```

* **Response Format:**
```json
{
  "success": true,
  "total": 312,
  "totalCatalog": 7122,
  "page": 1,
  "limit": 20,
  "totalPages": 16,
  "hasMore": true,
  "algorithm": "munowatch_newly_to_oldy",
  "data": [
    {
      "id": 67406,
      "title": "Civil War",
      "vj": "VJ Junior",
      "category": "Action",
      "genres": ["Action", "Luganda Dubbed"],
      "poster": "https://apposters.b-cdn.net/...",
      "backdrop": "https://apposters.b-cdn.net/...",
      "overview": "Official Luganda translated cinema release...",
      "rating": "8.6",
      "vote_average": 8.6,
      "runtime": "01h 49m",
      "year": "2025",
      "isTv": false,
      "is_series": false,
      "streamUrl": "https://pearlpix-cdn.b-cdn.net/...",
      "episodes": []
    }
  ]
}
```

---

### 4.3. `GET /api/v1/movie`
Retrieves detailed metadata for a single movie along with **10 related recommendations** (sharing the same VJ or category).

* **URL:** `https://freewatchug.online/api/v1/movie`
* **Method:** `GET`
* **Query Parameters:**

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `integer` / `string` | **Yes** | The unique movie or video ID (e.g. `67406`) |

* **Example Request:**
```http
GET https://freewatchug.online/api/v1/movie?id=67406
```

* **Response Format:**
```json
{
  "success": true,
  "data": {
    "id": 67406,
    "title": "Gladiator II",
    "vj": "VJ Junior",
    "category": "Action",
    "genres": ["Action", "Luganda Dubbed"],
    "category_id": 1,
    "poster": "https://apposters.b-cdn.net/...",
    "poster_path": "https://apposters.b-cdn.net/...",
    "backdrop": "https://apposters.b-cdn.net/...",
    "backdrop_path": "https://apposters.b-cdn.net/...",
    "overview": "Years after witnessing the death of Maximus...",
    "rating": "8.8",
    "vote_average": 8.8,
    "runtime": "02h 28m",
    "year": "2025",
    "isTv": false,
    "is_series": false,
    "series_code": null,
    "streamUrl": "https://pearlpix-cdn.b-cdn.net/gladiator2.mp4",
    "playingurl": "https://pearlpix-cdn.b-cdn.net/gladiator2.mp4",
    "episodes": [],
    "related": [
      {
        "id": 67390,
        "title": "Red One",
        "vj": "VJ Junior",
        "category": "Action",
        "poster": "https://apposters.b-cdn.net/...",
        "streamUrl": "https://pearlpix-cdn.b-cdn.net/..."
      }
    ]
  }
}
```

---

### 4.4. `GET /api/v1/series`
Fetches all playable episodes belonging to a television series or multi-part translated release.

* **URL:** `https://freewatchug.online/api/v1/series`
* **Method:** `GET`
* **Query Parameters:**

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `code` or `id` | `string` | **Yes** | Series slug code or parent movie ID (e.g. `mirzapur`, `squid-game`, `5421`) |

* **Example Request:**
```http
GET https://freewatchug.online/api/v1/series?code=squid-game
```

* **Response Format:**
```json
{
  "success": true,
  "data": {
    "id": "squid-game",
    "series_code": "squid-game",
    "title": "Squid Game (Season 2)",
    "episodes": [
      {
        "id": 1,
        "episodeNumber": 1,
        "title": "Episode 1: Bread and Lottery",
        "playingurl": "https://pearlpix-cdn.b-cdn.net/sg2_ep1.mp4",
        "streamUrl": "https://pearlpix-cdn.b-cdn.net/sg2_ep1.mp4",
        "image": "https://apposters.b-cdn.net/...",
        "vj": "VJ Junior"
      },
      {
        "id": 2,
        "episodeNumber": 2,
        "title": "Episode 2: The Tag",
        "playingurl": "https://pearlpix-cdn.b-cdn.net/sg2_ep2.mp4",
        "streamUrl": "https://pearlpix-cdn.b-cdn.net/sg2_ep2.mp4",
        "image": "https://apposters.b-cdn.net/...",
        "vj": "VJ Junior"
      }
    ]
  }
}
```

---

### 4.5. `GET /api/v1/search`
High-speed full-text search. Queries in-memory catalog cache first; if fewer than 8 results are found, it queries the live upstream MunoWatch cluster to discover deep/archived content.

* **URL:** `https://freewatchug.online/api/v1/search`
* **Method:** `GET`
* **Query Parameters:**

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `q` or `query` | `string` | **Yes** | Search keyword (movie title, actor, or VJ) |

* **Example Request:**
```http
GET https://freewatchug.online/api/v1/search?q=batman
```

* **Response Format:**
```json
{
  "success": true,
  "query": "batman",
  "total": 14,
  "data": [
    {
      "id": 65120,
      "title": "The Batman",
      "vj": "VJ Junior",
      "category": "Action",
      "poster": "https://apposters.b-cdn.net/...",
      "streamUrl": "https://pearlpix-cdn.b-cdn.net/..."
    }
  ]
}
```

---

### 4.6. `GET /api/v1/vjs`
Returns an indexed directory of all Video Jockeys active in the catalog, the number of translated titles attributed to them, and their local avatar image asset path.

* **URL:** `https://freewatchug.online/api/v1/vjs`
* **Method:** `GET`
* **Response Format:**
```json
{
  "success": true,
  "total": 31,
  "data": [
    {
      "name": "VJ Junior",
      "count": 1420,
      "avatar": "/vjs/vj junior.png"
    },
    {
      "name": "VJ Emmy",
      "count": 980,
      "avatar": "/vjs/vj emmy.png"
    },
    {
      "name": "VJ Ulio",
      "count": 640,
      "avatar": "/vjs/vj ulio.jpeg"
    },
    {
      "name": "VJ Jingo",
      "count": 590,
      "avatar": "/vjs/vj jingo.jpg"
    },
    {
      "name": "VJ Ice P",
      "count": 420,
      "avatar": "/vjs/vj iceP.jpeg"
    }
  ]
}
```

---

### 4.7. Companion & Admin Endpoints

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/munowatch-catalog` | `GET` | Direct raw proxy to MunoWatch public catalog with CORS bypass |
| `/api/cron-munowatch` | `GET` | Automatic cron job (runs every 15 mins) that pulls new releases, adds them to RTDB, and sends FCM notifications |
| `/api/send-push` | `POST` | Dispatches Firebase Cloud Messaging (FCM) high-priority notifications to `all_users` or specific topics |

---

## 5. TypeScript Interfaces

You can copy and paste these definitions directly into any TypeScript or Next.js project:

```typescript
export interface MunoEpisode {
  id: number | string;
  episodeNumber: number;
  title: string;
  streamUrl: string | null;
  playingurl: string | null;
  image?: string;
  vj?: string;
}

export interface MunoMovie {
  id: number;
  title: string;
  vj: string;
  category: string;
  genres: string[];
  category_id?: number;
  poster: string;
  poster_path: string;
  backdrop: string;
  backdrop_path: string;
  image: string;
  overview: string;
  rating: string;
  vote_average: number;
  runtime: string;
  duration: string;
  year: string;
  isTv: boolean;
  is_series: boolean;
  series_code: string | null;
  streamUrl: string | null;
  playingurl: string | null;
  episodes?: MunoEpisode[];
  related?: MunoMovie[];
}

export interface MunoVj {
  name: string;
  count: number;
  avatar: string;
}

export interface MunoDashboardData {
  featured: MunoMovie | null;
  vjs: MunoVj[];
  latest: MunoMovie[];
  continueWatching: (MunoMovie & { progress?: number; timeRemaining?: string })[];
  categories: {
    Action: MunoMovie[];
    'Sci-Fi': MunoMovie[];
    Romance: MunoMovie[];
    Horror: MunoMovie[];
    Drama: MunoMovie[];
    Animation: MunoMovie[];
    Series: MunoMovie[];
    [key: string]: MunoMovie[];
  };
  totalMovies: number;
  algorithm: string;
  timestamp: number;
}

export interface MunoPaginatedResponse {
  success: boolean;
  total: number;
  totalCatalog: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
  algorithm: string;
  data: MunoMovie[];
}
```

---

## 6. Implementation & Fetch Examples

### 6.1. Modern JavaScript / TypeScript (Axios or Fetch)

```javascript
class MunoWatchAPI {
  constructor(baseUrl = 'https://freewatchug.online/api/v1') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async fetchDashboard() {
    const res = await fetch(`${this.baseUrl}/dashboard`);
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
    const json = await res.json();
    return json.data;
  }

  async fetchMovies({ page = 1, limit = 40, vj, category, search } = {}) {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (vj) params.append('vj', vj);
    if (category) params.append('category', category);
    if (search) params.append('q', search);

    const res = await fetch(`${this.baseUrl}/movies?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
    return await res.json();
  }

  async fetchMovieById(id) {
    const res = await fetch(`${this.baseUrl}/movie?id=${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
    const json = await res.json();
    return json.data;
  }

  async fetchSeriesEpisodes(codeOrId) {
    const res = await fetch(`${this.baseUrl}/series?code=${encodeURIComponent(codeOrId)}`);
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
    const json = await res.json();
    return json.data;
  }

  async search(query) {
    const res = await fetch(`${this.baseUrl}/search?q=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
    const json = await res.json();
    return json.data;
  }

  async fetchVjs() {
    const res = await fetch(`${this.baseUrl}/vjs`);
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
    const json = await res.json();
    return json.data;
  }
}

// Example Usage:
const api = new MunoWatchAPI();
api.fetchDashboard().then(dashboard => {
  console.log('Hero Title:', dashboard.featured?.title);
  console.log('Latest releases count:', dashboard.latest.length);
});
```

---

### 6.2. React / Next.js Custom Hook

```typescript
import { useState, useEffect } from 'react';

export function useMunoDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    fetch('https://freewatchug.online/api/v1/dashboard')
      .then(res => {
        if (!res.ok) throw new Error(`Failed to load: ${res.status}`);
        return res.json();
      })
      .then(json => {
        if (isMounted && json.success) {
          setData(json.data);
          setLoading(false);
        }
      })
      .catch(err => {
        if (isMounted) {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => { isMounted = false; };
  }, []);

  return { data, loading, error };
}
```

---

### 6.3. Flutter / Dart (Dio Implementation)

```dart
import 'package:dio/dio.dart';

class MunoApiClient {
  static const String baseUrl = 'https://freewatchug.online/api/v1';
  final Dio _dio;

  MunoApiClient({Dio? dio})
      : _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: baseUrl,
                connectTimeout: const Duration(seconds: 10),
                receiveTimeout: const Duration(seconds: 12),
                headers: {
                  'User-Agent': 'FreeWatchClient/2.0 (Dart/Flutter)',
                  'Accept': 'application/json',
                },
              ),
            );

  /// Fetch full dashboard payload
  Future<Map<String, dynamic>> getDashboard() async {
    final response = await _dio.get('/dashboard');
    if (response.statusCode == 200 && response.data['success'] == true) {
      return Map<String, dynamic>.from(response.data['data']);
    }
    throw Exception('Failed to load dashboard');
  }

  /// Paginated movies
  Future<Map<String, dynamic>> getMovies({
    int page = 1,
    int limit = 40,
    String? vj,
    String? category,
    String? search,
  }) async {
    final queryParams = <String, dynamic>{
      'page': page,
      'limit': limit,
    };
    if (vj != null) queryParams['vj'] = vj;
    if (category != null) queryParams['category'] = category;
    if (search != null) queryParams['q'] = search;

    final response = await _dio.get('/movies', queryParameters: queryParams);
    if (response.statusCode == 200 && response.data['success'] == true) {
      return Map<String, dynamic>.from(response.data);
    }
    throw Exception('Failed to load movies');
  }

  /// Get single movie by ID with related items
  Future<Map<String, dynamic>> getMovie(int id) async {
    final response = await _dio.get('/movie', queryParameters: {'id': id});
    if (response.statusCode == 200 && response.data['success'] == true) {
      return Map<String, dynamic>.from(response.data['data']);
    }
    throw Exception('Failed to fetch movie $id');
  }

  /// Search catalog
  Future<List<dynamic>> search(String query) async {
    final response = await _dio.get('/search', queryParameters: {'q': query});
    if (response.statusCode == 200 && response.data['success'] == true) {
      return List<dynamic>.from(response.data['data']);
    }
    return [];
  }
}
```

---

### 6.4. Python 3 (Requests / Async HTTPX)

```python
import requests
from typing import Optional, Dict, Any, List

class MunoWatchClient:
    def __init__(self, base_url: str = "https://freewatchug.online/api/v1"):
        self.base_url = base_url.rstrip("/")
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": "FreeWatchPython/1.0",
            "Accept": "application/json"
        })

    def get_dashboard(self) -> Dict[str, Any]:
        resp = self.session.get(f"{self.base_url}/dashboard", timeout=10)
        resp.raise_for_status()
        return resp.json().get("data", {})

    def get_movies(
        self,
        page: int = 1,
        limit: int = 40,
        vj: Optional[str] = None,
        category: Optional[str] = None,
        search: Optional[str] = None
    ) -> Dict[str, Any]:
        params = {"page": page, "limit": limit}
        if vj:
            params["vj"] = vj
        if category:
            params["category"] = category
        if search:
            params["q"] = search

        resp = self.session.get(f"{self.base_url}/movies", params=params, timeout=10)
        resp.raise_for_status()
        return resp.json()

    def get_movie_detail(self, movie_id: int) -> Dict[str, Any]:
        resp = self.session.get(f"{self.base_url}/movie", params={"id": movie_id}, timeout=10)
        resp.raise_for_status()
        return resp.json().get("data", {})

    def search(self, query: str) -> List[Dict[str, Any]]:
        resp = self.session.get(f"{self.base_url}/search", params={"q": query}, timeout=10)
        resp.raise_for_status()
        return resp.json().get("data", [])

if __name__ == "__main__":
    client = MunoWatchClient()
    dashboard = client.get_dashboard()
    featured = dashboard.get("featured", {})
    print(f"Featured: {featured.get('title')} ({featured.get('vj')})")
    print(f"Direct Stream URL: {featured.get('streamUrl')}")
```

---

### 6.5. cURL Terminal Commands

```bash
# 1. Fetch Home Screen Dashboard Payload
curl -s "https://freewatchug.online/api/v1/dashboard" | jq .

# 2. Fetch Latest 20 Movies
curl -s "https://freewatchug.online/api/v1/movies?page=1&limit=20" | jq .

# 3. Filter by VJ Junior
curl -s "https://freewatchug.online/api/v1/movies?vj=Junior&limit=10" | jq .

# 4. Filter by Action Category
curl -s "https://freewatchug.online/api/v1/movies?category=Action&limit=10" | jq .

# 5. Get Movie Details (ID 67406)
curl -s "https://freewatchug.online/api/v1/movie?id=67406" | jq .

# 6. Get Series Episodes
curl -s "https://freewatchug.online/api/v1/series?code=squid-game" | jq .

# 7. Search for Titles
curl -s "https://freewatchug.online/api/v1/search?q=avatar" | jq .

# 8. List All VJs and Movie Counts
curl -s "https://freewatchug.online/api/v1/vjs" | jq .
```

---

## 7. Portability & Self-Hosting Guide

If you want to migrate or reuse this API in another project or hosting environment:

### Method A: Deploy on Vercel (Recommended)
1. Copy the `api/` directory into your project root.
2. In your `vercel.json`, declare:
   ```json
   {
     "version": 2,
     "rewrites": [
       { "source": "/api/(.*)", "destination": "/api/$1" }
     ]
   }
   ```
3. Set environment variable (optional for FCM push notifications):
   - `FIREBASE_SERVICE_ACCOUNT`: Content of your Firebase Admin private key JSON.
4. Deploy:
   ```bash
   vercel --prod
   ```

### Method B: Standalone Node.js / Express Server
Wrap `catalogService.js` in a lightweight Express server:

```javascript
import express from 'express';
import cors from 'cors';
import {
  getDashboardData,
  getMoviesPaginated,
  getMovieById,
  getSeriesEpisodes,
  searchCatalog,
  getFullCatalog,
  getVjAvatar
} from './api/v1/_lib/catalogService.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/v1/dashboard', async (req, res) => {
  res.json({ success: true, data: await getDashboardData() });
});

app.get('/api/v1/movies', async (req, res) => {
  const result = await getMoviesPaginated(req.query);
  res.json({ success: true, ...result });
});

app.get('/api/v1/movie', async (req, res) => {
  const movie = await getMovieById(req.query.id);
  if (!movie) return res.status(404).json({ error: 'Not found' });
  const catalog = await getFullCatalog();
  const related = catalog.filter(m => m.id !== movie.id && (m.vj === movie.vj || m.category === movie.category)).slice(0, 10);
  res.json({ success: true, data: { ...movie, related } });
});

app.get('/api/v1/series', async (req, res) => {
  const code = req.query.code || req.query.id;
  res.json({ success: true, data: await getSeriesEpisodes(code) });
});

app.get('/api/v1/search', async (req, res) => {
  res.json({ success: true, data: await searchCatalog(req.query.q) });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`MunoWatch API Server listening on port ${PORT}`));
```

---

## 8. Best Practices & Video Player Integration

1. **Player Compatibility**:
   - **Android / Android TV**: Use **Media3 / ExoPlayer**. Ensure `DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true)` is enabled to handle CDN redirects.
   - **iOS / macOS**: Use **AVPlayer**. Supports direct MP4 playback.
   - **Web / React**: Use **Video.js** or native HTML5 `<video controls playsinline src="...">`.
2. **Referrer & User-Agent**:
   - Some upstream CDNs enforce basic User-Agent checking. When fetching streams directly on client players, pass headers:
     ```http
     User-Agent: FreeWatch/2.0 (Mobile/TV)
     ```
3. **Graceful Fallback**:
   - If a specific stream URL returns HTTP 403 or 404, query `GET /api/v1/movie?id=<id>` again to get the dynamically refreshed stream URL from the RTDB fallback mirror.

---

## 9. Cryptographic Checksum & Verification

To verify that this document has not been tampered with or corrupted:

* **File Name:** `MUNOWATCH_API.md`
* **Verification Command:**
  ```bash
  md5 -q MUNOWATCH_API.md
  # or on Linux:
  md5sum MUNOWATCH_API.md
  ```
