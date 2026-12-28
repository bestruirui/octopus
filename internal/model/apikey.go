package model

type APIKey struct {
	ID              int      `json:"id" gorm:"primaryKey"`
	Name            string   `json:"name" gorm:"not null"`
	APIKey          string   `json:"api_key" gorm:"not null"`
	Enabled         bool     `json:"enabled" gorm:"default:true"`
	ExpireAt        int64    `json:"expire_at,omitempty"`
	MaxCost         float64  `json:"max_cost,omitempty"`
	MaxConcurrency  int      `json:"max_concurrency" gorm:"not null;default:0" binding:"gte=0,lte=1000000"` // 同一 API Key 的并发请求上限, 0 表示不限制。
	SupportedModels []string `json:"supported_models" gorm:"serializer:json"`                               // 允许访问的分组名称, 空表示不限制; 以 JSON 数组存储, 读写两侧都无需再拆分隔符。
}
