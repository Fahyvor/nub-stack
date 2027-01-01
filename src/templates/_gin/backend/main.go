package main

import (
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "3000"
	}

	publicDir := os.Getenv("PUBLIC_DIR")
	if publicDir == "" {
		publicDir = "public"
	}
	indexFile := filepath.Join(publicDir, "index.html")

	router := gin.Default()
	router.Static("/assets", filepath.Join(publicDir, "assets"))

	api := router.Group("/api")
	{
		api.GET("/health", func(c *gin.Context) {
			c.JSON(http.StatusOK, gin.H{
				"status":    "online",
				"message":   "nub-stack backend is healthy",
				"server":    "Go + Gin",
				"timestamp": time.Now().UTC().Format(time.RFC3339Nano),
			})
		})
		api.GET("/hello", func(c *gin.Context) {
			c.JSON(http.StatusOK, gin.H{
				"greeting": "Hello from {{PROJECT_NAME}} API!",
			})
		})
	}

	router.NoRoute(func(c *gin.Context) {
		requestPath := c.Request.URL.Path
		if requestPath == "/api" || strings.HasPrefix(requestPath, "/api/") {
			c.JSON(http.StatusNotFound, gin.H{"error": "API route not found"})
			return
		}

		if strings.HasPrefix(requestPath, "/assets/") {
			c.JSON(http.StatusNotFound, gin.H{"error": "Asset not found"})
			return
		}

		// Serve real files at the public root (favicon.ico, robots.txt, ...).
		if requestPath != "/" {
			cleanPath := filepath.Clean(strings.TrimPrefix(requestPath, "/"))
			candidate := filepath.Join(publicDir, cleanPath)
			if rel, err := filepath.Rel(publicDir, candidate); err != nil || strings.HasPrefix(rel, "..") {
				c.JSON(http.StatusNotFound, gin.H{"error": "Not found"})
				return
			}
			if info, err := os.Stat(candidate); err == nil && !info.IsDir() {
				c.File(candidate)
				return
			}
		}

		if _, err := os.Stat(indexFile); err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Frontend not built yet. Run `{{RUN}} build` first."})
			return
		}

		c.File(indexFile)
	})

	if err := router.Run(":" + port); err != nil {
		log.Fatal(err)
	}
}
