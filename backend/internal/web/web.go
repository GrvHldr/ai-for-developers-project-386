// Package web serves the static files of the built frontend,
// falling back to index.html so client-side routes resolve
// on a fresh page load.
package web

import (
	"net/http"
	"os"
	"path"
	"path/filepath"
)

// Handler serves files from dir. Paths that do not match a file,
// including BrowserRouter routes such as /book, serve index.html.
func Handler(dir string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		// The leading slash keeps Clean rooted, so ".." segments
		// can never escape dir.
		name := path.Clean("/" + r.URL.Path)
		full := filepath.Join(dir, name)
		if info, err := os.Stat(full); err == nil && !info.IsDir() {
			http.ServeFile(w, r, full)
			return
		}
		http.ServeFile(w, r, filepath.Join(dir, "index.html"))
	})
}
