package middleware

import (
	"net/http"
	"sync"

	"github.com/gin-gonic/gin"
)

const (
	contextKeyAPIKeyID             = "api_key_id"
	contextKeyAPIKeyMaxConcurrency = "api_key_max_concurrency"
)

// apiKeyConcurrencyMu 保护全部 API Key 的进程内并发计数。
// apiKeyInFlight 按 API Key 主键记录正在执行的请求数, 不限流时同样计数以支持在线调整。
var (
	apiKeyConcurrencyMu sync.Mutex
	apiKeyInFlight      = make(map[int]int)
)

type concurrencyErrorResponse struct {
	Type  string                 `json:"type"`
	Error concurrencyErrorDetail `json:"error"`
}

type concurrencyErrorDetail struct {
	Type    string `json:"type"`
	Message string `json:"message"`
}

// APIKeyConcurrency 按 API Key 限制本进程内正在执行的请求数, 0 表示不限制。
// 计数覆盖一次完整的 c.Next (含重试与流式响应), 请求结束即释放, 锁不跨越 c.Next。
func APIKeyConcurrency() gin.HandlerFunc {
	return func(c *gin.Context) {
		keyID := c.GetInt(contextKeyAPIKeyID)
		maxConcurrency := c.GetInt(contextKeyAPIKeyMaxConcurrency)

		apiKeyConcurrencyMu.Lock()
		current := apiKeyInFlight[keyID]
		if maxConcurrency > 0 && current >= maxConcurrency {
			apiKeyConcurrencyMu.Unlock()
			c.Header("Retry-After", "1")
			c.AbortWithStatusJSON(http.StatusTooManyRequests, concurrencyErrorResponse{
				Type: "error",
				Error: concurrencyErrorDetail{
					Type:    "rate_limit_error",
					Message: "API key concurrency limit exceeded",
				},
			})
			return
		}
		apiKeyInFlight[keyID] = current + 1
		apiKeyConcurrencyMu.Unlock()

		defer func() {
			apiKeyConcurrencyMu.Lock()
			if remaining := apiKeyInFlight[keyID] - 1; remaining > 0 {
				apiKeyInFlight[keyID] = remaining
			} else {
				delete(apiKeyInFlight, keyID)
			}
			apiKeyConcurrencyMu.Unlock()
		}()

		c.Next()
	}
}
