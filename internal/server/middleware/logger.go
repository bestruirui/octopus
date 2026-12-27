package middleware

import "github.com/gin-gonic/gin"

func Logger() gin.HandlerFunc {
	return gin.LoggerWithConfig(gin.LoggerConfig{
		// Catalog requests are authenticated and can carry arbitrary query
		// parameters. Keep those parameters out of the debug access log.
		SkipPaths: []string{"/v1/codex/models"},
	})
}
