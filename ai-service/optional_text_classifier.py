"""Optional adapter for a locally trained scikit-learn text pipeline."""

import importlib
import logging
import os
import pickle
from pathlib import Path
from typing import Dict

from technology_ontology import canonical_domain

logger = logging.getLogger("collabflow-ai.ml")


def predict_domain_scores(resume_text: str) -> Dict[str, float]:
    model_path = os.getenv("ML_MODEL_PATH", "").strip()
    if not model_path:
        return {}
    if not Path(model_path).is_file():
        logger.warning("Configured ML_MODEL_PATH does not point to a file; skipping ML classifier.")
        return {}

    try:
        joblib = importlib.import_module("joblib")
        model = joblib.load(model_path)
        if not hasattr(model, "predict"):
            logger.warning("Configured ML model does not expose predict(); skipping ML classifier.")
            return {}

        if not hasattr(model, "predict_proba") or not hasattr(model, "classes_"):
            logger.warning("ML model has no calibrated class probabilities; skipping ML classifier.")
            return {}

        probabilities = model.predict_proba([resume_text])[0]
        return {
            canonical_domain(str(label)): max(0.0, min(100.0, float(score) * 100))
            for label, score in zip(model.classes_, probabilities)
        }
    except (ImportError, OSError, ValueError, TypeError, AttributeError, EOFError, pickle.UnpicklingError, RuntimeError) as error:
        logger.warning("Optional ML classifier unavailable (%s); continuing without it.", type(error).__name__)
        return {}
