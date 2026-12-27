package handlers

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"strings"

	"github.com/bestruirui/octopus/internal/model"
	"github.com/bestruirui/octopus/internal/op"
	"github.com/bestruirui/octopus/internal/server/resp"
	"github.com/gin-gonic/gin"
)

const (
	defaultCodexInstructionsTemplate       = "You are a coding agent running in the Codex CLI. Be precise, concise, safe, and helpful. Use available tools to inspect files, run commands, edit code, and verify changes before reporting results."
	defaultCodexContextWindow        int64 = 272000
	defaultCodexTruncationLimit      int64 = 10000
)

func getCodexModelCatalog(c *gin.Context) {
	settingDefault, _ := op.SettingGetString(model.SettingKeyCodexDefaultModel)
	catalog := buildCodexModelCatalog(listAuthorizedModels(c), c.Query("default_model"), settingDefault)
	payload, err := json.Marshal(catalog)
	if err != nil {
		resp.Error(c, http.StatusInternalServerError, resp.ErrInternalServer)
		return
	}

	sum := sha256.Sum256(payload)
	c.Header("ETag", fmt.Sprintf(`"%x"`, sum[:16]))
	c.Header("Cache-Control", "private, no-cache")
	// Codex expects a full catalog body, even if a caller sends If-None-Match.
	c.Data(http.StatusOK, "application/json; charset=utf-8", payload)
}

func buildCodexModelCatalog(models []string, queryDefault, settingDefault string) model.CodexModelCatalog {
	slugs := make([]string, 0, len(models))
	seen := make(map[string]struct{}, len(models))
	for _, name := range models {
		slug := strings.TrimSpace(name)
		if _, ok := seen[slug]; slug == "" || ok {
			continue
		}
		seen[slug] = struct{}{}
		slugs = append(slugs, slug)
	}
	// Sort after trimming so lexical fallback applies to the actual catalog slugs.
	slices.Sort(slugs)

	// Move the first eligible default to the front without reordering other slugs.
	for _, preferred := range []string{queryDefault, settingDefault} {
		if i := slices.Index(slugs, strings.TrimSpace(preferred)); i >= 0 {
			slug := slugs[i]
			copy(slugs[1:i+1], slugs[:i])
			slugs[0] = slug
			break
		}
	}

	catalog := model.CodexModelCatalog{Models: make([]model.CodexModelInfo, 0, len(slugs))}
	for priority, slug := range slugs {
		catalog.Models = append(catalog.Models, model.CodexModelInfo{
			Slug:                       slug,
			DisplayName:                slug,
			SupportedReasoningLevels:   []model.CodexReasoningLevel{},
			ShellType:                  "unified_exec",
			Visibility:                 "list",
			SupportedInAPI:             true,
			Priority:                   priority,
			SupportVerbosity:           false,
			TruncationPolicy:           model.CodexTruncationPolicy{Mode: "bytes", Limit: defaultCodexTruncationLimit},
			ContextWindow:              defaultCodexContextWindow,
			ExperimentalSupportedTools: []string{},
			InputModalities:            []string{"text", "image"},
			ModelMessages:              model.CodexModelMessages{InstructionsTemplate: defaultCodexInstructionsTemplate},
		})
	}
	return catalog
}
