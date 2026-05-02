DOCKER ?= docker
IMAGE ?= browser-inspect:latest
CONTAINER ?= browser-inspect
HOST_PORT ?= 8239
CONTAINER_PORT ?= 3000
NODE_ENV ?= production
DB_VOLUME ?= browser-inspect-data
DB_DIR ?= /app/data
SQLITE_DB_PATH ?= $(DB_DIR)/sqlite-$(NODE_ENV).sqlite3

.PHONY: help build run stop rm clear logs shell status restart dev

help:
	@echo "Docker orchestration targets:"
	@echo "  make build      Build image ($(IMAGE))"
	@echo "  make run        Run container ($(CONTAINER)) in detached mode"
	@echo "  make stop       Stop container"
	@echo "  make rm         Remove container"
	@echo "  make clear      Stop/remove container + remove image + remove volume"
	@echo "  make logs       Tail container logs"
	@echo "  make shell      Open shell inside running container"
	@echo "  make status     Show container status"
	@echo "  make restart    Restart container"
	@echo ""
	@echo "Local development:"
	@echo "  make dev        Run server locally in development mode (npm run start:dev)"
	@echo ""
	@echo "Overridable vars:"
	@echo "  IMAGE, CONTAINER, HOST_PORT, CONTAINER_PORT, NODE_ENV, DB_VOLUME"

build:
	$(DOCKER) build -t $(IMAGE) .

run: stop rm
	$(DOCKER) volume create $(DB_VOLUME)
	$(DOCKER) run -d \
		--name $(CONTAINER) \
		-p $(HOST_PORT):$(CONTAINER_PORT) \
		-e NODE_ENV=$(NODE_ENV) \
		-e PORT=$(CONTAINER_PORT) \
		-e SQLITE_DB_PATH=$(SQLITE_DB_PATH) \
		-v $(DB_VOLUME):$(DB_DIR) \
		$(IMAGE)
	@echo "App running at http://localhost:$(HOST_PORT)"

stop:
	-$(DOCKER) stop $(CONTAINER)

rm:
	-$(DOCKER) rm $(CONTAINER)

clear: stop rm
	-$(DOCKER) rmi $(IMAGE)
	-$(DOCKER) volume rm $(DB_VOLUME)

logs:
	$(DOCKER) logs -f $(CONTAINER)

shell:
	$(DOCKER) exec -it $(CONTAINER) /bin/sh

status:
	$(DOCKER) ps -a --filter name=^/$(CONTAINER)$$

restart: stop run

dev:
	npm run start:dev
