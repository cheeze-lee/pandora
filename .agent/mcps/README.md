# MCP Server Configuration

This directory contains MCP (Model Context Protocol) server configurations for the agent pipeline.

## Files

- `baseline.yml` — Default MCP servers shipped with the template
- Project-specific overrides can be added by creating additional YAML files

## Adding Project-Specific Servers

Create a file like `project.yml` with the same format as `baseline.yml`. If a server has the same name as one in `baseline.yml`, the project config takes precedence.

## Server Configuration

Each server entry requires:
- `command` — The command to start the MCP server
- `description` — What the server provides
- `stages` — Which pipeline stages should have access to this server

Optional:
- `args` — Command-line arguments
- `env` — Environment variables specific to this server
