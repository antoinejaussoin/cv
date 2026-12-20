VERSION := $(shell cat VERSION)

build:
	docker compose build

run:
	docker compose up --build

dev-db:
	docker compose up postgres pgadmin

publish:
	docker buildx build --pull --platform linux/arm64,linux/amd64 \
		-t antoinejaussoin/cv:${VERSION} \
		-t antoinejaussoin/cv:latest \
		--push .
	docker push antoinejaussoin/cv:${VERSION}
	docker push antoinejaussoin/cv:latest
	$(MAKE) update

update:
	ssh drawbridge 'cd /home/antoine/docker/cv && make update'
