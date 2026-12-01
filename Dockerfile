FROM alpine:latest
WORKDIR /

# Copy Rust source files
RUN mkdir /build
WORKDIR /build
COPY ./src src
COPY ./Cargo.toml Cargo.toml

# Install Rust
RUN apk add --no-cache build-base rust cargo

# Build the Rust project
RUN cargo build --release

# Copy the built binary to a minimal image
WORKDIR /
RUN ls -la /build/target/release/
RUN cp /build/target/release/NewsDisplay .


# Use a minimal base image for the final container
FROM alpine:latest
WORKDIR /

# Install runtime dependencies

RUN apk upgrade --no-cache && \
apk add --no-cache ca-certificates gcc bash openssl libgcc libstdc++ nano


# Copy the binary from the build stage
COPY --from=0 /NewsDisplay .   

# Copy the www directory
COPY ./www /www 

# Copy the Rocket.toml configuration file
COPY ./Rocket.toml /Rocket.toml

COPY ./config.json /config.json


# Run the application
CMD [ "/NewsDisplay" ]
