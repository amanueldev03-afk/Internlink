# Production setup

Set `JWT_SECRET` for production Compose to a unique secret of at least 32
characters. Generate it with `openssl rand -hex 32`.

Production Compose requires `TRUSTED_PROXY_CIDRS`. Set it to a comma-separated
list of the IP addresses or CIDRs for every trusted reverse-proxy hop in the
forwarded chain, including the proxy that connects directly to the API. The
API trusts forwarded client addresses only from those proxies. Leave this
setting unset only for direct API launches outside the production Compose
configuration. Use the actual proxy addresses for the deployment rather than
a broad private-network range.

The Nginx configuration forwards `X-Forwarded-For`, which Express uses after
the trusted-proxy list is configured.
