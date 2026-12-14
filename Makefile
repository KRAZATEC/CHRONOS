PY = uv run --frozen python
RELEASE ?= blr-02

.PHONY: inventory prepare composite registration train evaluate package verify activate test
inventory:
	$(PY) -m pipeline.inventory --existing --download
prepare: inventory
	$(PY) -m pipeline.prepare
composite: prepare
	$(PY) -m pipeline.composite
registration: composite
	$(PY) -m pipeline.registration
train: composite
	$(PY) -m ml.train
evaluate: train
	$(PY) -m ml.evaluate
package: registration
	$(PY) -m pipeline.package $(RELEASE) $(if $(filter 1,$(MODEL)),--model)
ifeq ($(MODEL),1)
package: evaluate
endif
verify: package
	$(PY) -m pipeline.verify $(RELEASE)
activate:
	$(PY) -m pipeline.verify $(RELEASE) --activate
test:
	$(PY) -m pytest -q
	$(PY) tests/fixtures/check_summary.py
	npm test
