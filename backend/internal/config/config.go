// Package config loads runtime settings from environment variables.
package config

import (
	"fmt"
	"os"
	"time"
)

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
	// WebDir is the directory with the built frontend to serve,
	// "" to serve the API only.
	WebDir string
}

// WorkingHours is the owner's working day as offsets from midnight.
type WorkingHours struct {
	// Start is the time of day the working day starts.
	Start time.Duration
	// End is the time of day the working day ends.
	End time.Duration
}

// Duration returns the length of the working day.
func (w WorkingHours) Duration() time.Duration {
	return w.End - w.Start
}

// Load reads the configuration from environment variables,
// applying defaults for missing or empty values.
func Load() Config {
	return Config{
		Port:           getenv("PORT", "8080"),
		OwnerName:      getenv("OWNER_NAME", "Calendar Owner"),
		OwnerWorkStart: getenv("OWNER_WORK_START", "09:00"),
		OwnerWorkEnd:   getenv("OWNER_WORK_END", "18:00"),
		WebDir:         getenv("WEB_DIR", ""),
	}
}

// WorkingHours parses the owner's working hours from the configuration.
func (c Config) WorkingHours() (WorkingHours, error) {
	start, err := parseClock("OWNER_WORK_START", c.OwnerWorkStart)
	if err != nil {
		return WorkingHours{}, err
	}
	end, err := parseClock("OWNER_WORK_END", c.OwnerWorkEnd)
	if err != nil {
		return WorkingHours{}, err
	}
	if end <= start {
		return WorkingHours{}, fmt.Errorf(
			"OWNER_WORK_END (%s) must be after OWNER_WORK_START (%s)",
			c.OwnerWorkEnd,
			c.OwnerWorkStart,
		)
	}
	return WorkingHours{Start: start, End: end}, nil
}

func parseClock(name, value string) (time.Duration, error) {
	t, err := time.Parse("15:04", value)
	if err != nil {
		return 0, fmt.Errorf("invalid %s %q: expected HH:MM", name, value)
	}
	return time.Duration(t.Hour())*time.Hour + time.Duration(t.Minute())*time.Minute, nil
}

func getenv(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return fallback
}
