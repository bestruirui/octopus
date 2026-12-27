package model

type LLMPrice struct {
	Input      float64 `json:"input"`
	Output     float64 `json:"output"`
	CacheRead  float64 `json:"cache_read"`
	CacheWrite float64 `json:"cache_write"`
}

type LLMInfo struct {
	Name string `json:"name" gorm:"primaryKey;not null"`
	LLMPrice
}

type OpenAIModel struct {
	ID      string `json:"id"`
	Object  string `json:"object"`
	Created int    `json:"created"`
	OwnedBy string `json:"owned_by"`
}

type OpenAIModelList struct {
	Object string        `json:"object"`
	Data   []OpenAIModel `json:"data"`
}
type AnthropicModel struct {
	ID          string `json:"id"`
	CreatedAt   string `json:"created_at"`
	DisplayName string `json:"display_name"`
	Type        string `json:"type"`
}

type AnthropicModelList struct {
	Data    []AnthropicModel `json:"data"`
	FirstID string           `json:"first_id"`
	HasMore bool             `json:"has_more"`
	LastID  string           `json:"last_id"`
}

type CodexModelCatalog struct {
	Models []CodexModelInfo `json:"models"`
}

type CodexModelInfo struct {
	Slug                       string                `json:"slug"`
	DisplayName                string                `json:"display_name"`
	SupportedReasoningLevels   []CodexReasoningLevel `json:"supported_reasoning_levels"`
	ShellType                  string                `json:"shell_type"`
	Visibility                 string                `json:"visibility"`
	SupportedInAPI             bool                  `json:"supported_in_api"`
	Priority                   int                   `json:"priority"`
	SupportVerbosity           bool                  `json:"support_verbosity"`
	TruncationPolicy           CodexTruncationPolicy `json:"truncation_policy"`
	ContextWindow              int64                 `json:"context_window"`
	ExperimentalSupportedTools []string              `json:"experimental_supported_tools"`
	InputModalities            []string              `json:"input_modalities"`
	ModelMessages              CodexModelMessages    `json:"model_messages"`
}

type CodexReasoningLevel struct {
	Effort      string `json:"effort"`
	Description string `json:"description"`
}

type CodexTruncationPolicy struct {
	Mode  string `json:"mode"`
	Limit int64  `json:"limit"`
}

type CodexModelMessages struct {
	InstructionsTemplate string `json:"instructions_template"`
}
