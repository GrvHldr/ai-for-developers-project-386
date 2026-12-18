// Package config loads runtime settings from environment variables.
package config

import "os"

// Config holds runtime settings for the booking server.
type Config struct {
	// Port is the HTTP port the API server listens on.
	Port string
	// OwnerName is the predefined calendar owner set via configuration.
	OwnerName string
	// OwnerWorkStart is the start of the owner's working day, "HH:MM".
	OwnerWorkStart string
	// OwnerWorkEnd is the end of the owner's working day, "HH:MM".
	OwnerWorkEnd string
}

// Load reads the configuration from environment variables,
// applying defaults for missing or empty values.
func Load() Config {
	return Config{
		Port:           getenv("PORT", "8080"),
		OwnerName:      getenv("OWNER_NAME", "Calendar Owner"),
		OwnerWorkStart: getenv("OWNER_WORK_START", "09:00"),
		OwnerWorkEnd:   getenv("OWNER_WORK_END", "18:00"),
	}
}

func getenv(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return fallback
}
