"""
Offline RAG evaluation using RAGAS.

Run from the backend directory:
    python scripts/evaluate_rag.py --dataset evaluation/testset.jsonl

Each JSONL row must contain:
    {"question": "...", "reference": "Expected answer grounded in the resume."}

This script makes model calls and may incur OpenAI API charges.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from langchain_openai import ChatOpenAI
from ragas import EvaluationDataset, evaluate
from ragas.llms import LangchainLLMWrapper
from ragas.metrics import Faithfulness, LLMContextRecall, FactualCorrectness

from app.config import settings
from app.knowledge import retrieve, validate_openai_configuration, validate_supabase_configuration
from app.rag import generate_answer


def load_testset(path: Path) -> list[dict]:
    rows = []
    for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        row = json.loads(line)
        if not row.get("question") or not row.get("reference"):
            raise ValueError(
                f"Line {line_number} must contain non-empty question and reference."
            )
        rows.append(row)
    if not rows:
        raise ValueError("Evaluation dataset is empty.")
    return rows


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--dataset",
        default="evaluation/testset.jsonl",
        help="JSONL file containing question and reference fields.",
    )
    parser.add_argument(
        "--output",
        default="evaluation/results.csv",
        help="CSV path for evaluation scores.",
    )
    args = parser.parse_args()

    validate_openai_configuration()
    validate_supabase_configuration()

    testset = load_testset(Path(args.dataset))
    samples = []

    for item in testset:
        question = item["question"]
        docs = retrieve(question, limit=5)
        contexts = [doc["text"] for doc in docs]
        context = "\n\n".join(contexts)
        answer = generate_answer(question, context, history=[])

        samples.append(
            {
                "user_input": question,
                "retrieved_contexts": contexts,
                "response": answer,
                "reference": item["reference"],
            }
        )

    evaluation_dataset = EvaluationDataset.from_list(samples)
    evaluator_llm = LangchainLLMWrapper(
        ChatOpenAI(
            model=settings.openai_chat_model,
            api_key=settings.openai_api_key.strip(),
            base_url=settings.openai_base_url.rstrip("/"),
            temperature=0,
        )
    )

    result = evaluate(
        dataset=evaluation_dataset,
        metrics=[
            Faithfulness(),
            LLMContextRecall(),
            FactualCorrectness(),
        ],
        llm=evaluator_llm,
    )

    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    result.to_pandas().to_csv(output_path, index=False)
    print(result)
    print(f"Saved evaluation results to: {output_path}")


if __name__ == "__main__":
    main()
