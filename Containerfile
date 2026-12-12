FROM docker.io/library/debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev openjdk-17-jre-headless && rm -rf /var/lib/apt/lists/*
COPY .runtime/Mars.jar /opt/Mars.jar
COPY run.sh /opt/run.sh
USER 65534:65534
WORKDIR /tmp
ENTRYPOINT ["/bin/sh","/opt/run.sh"]
