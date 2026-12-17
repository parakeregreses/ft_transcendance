.PHONY: all no-seed up down clean fclean re logs studio

COMPOSE := docker compose

# default: start containers, apply migrations and seed database
all: up
	@echo "waiting for database..."
	@until $(COMPOSE) exec -T db pg_isready > /dev/null 2>&1; do sleep 1; done
	$(COMPOSE) exec -T web npx prisma migrate deploy
	$(COMPOSE) exec -T web npx prisma db seed

# seed database manually
seed:
	$(COMPOSE) exec -T web npx prisma db seed

# start containers and apply migrations without seeding
no-seed: up
	@echo "waiting for database..."
	@until $(COMPOSE) exec -T db pg_isready > /dev/null 2>&1; do sleep 1; done
	$(COMPOSE) exec -T web npx prisma migrate deploy

up:
	$(COMPOSE) up -d

down:
	$(COMPOSE) down

clean:
	$(COMPOSE) down --volumes

fclean:
	$(COMPOSE) down --volumes --rmi all
	@rm -rf ops/backups

re: fclean all

logs:
	$(COMPOSE) logs -f

studio:
	$(COMPOSE) run --rm --no-deps -p 127.0.0.1:5555:5555 web ./node_modules/.bin/prisma studio --port 5555 --browser none || true
# 	$(COMPOSE) exec web npx prisma studio --hostname 0.0.0.0
