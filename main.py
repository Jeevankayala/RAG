from langchain_openai import ChatOpenAI
from openevals.llm import create_llm_as_judge
from openevals.prompts import CORRECTNESS_PROMPT, CONCISENESS_PROMPT

# --- 1. A plain LLM call (no agent, no tools) ---
llm = ChatOpenAI(model="gpt-4o-mini")

question = "What is the time complexity of binary search?"
response = llm.invoke(question)
answer = response.content
print("=== LLM answer ===")
print(answer)

# --- 2. Correctness eval: compare against a known-good reference ---
correctness_judge = create_llm_as_judge(
    prompt=CORRECTNESS_PROMPT,
    model="openai:gpt-4o-mini",
)

correctness_result = correctness_judge(
    inputs=question,
    outputs=answer,
    reference_outputs="O(log n), because the search space is halved on each step.",
)
print("\n=== Correctness eval (should PASS) ===")
print(correctness_result)

# --- 3. Deliberately wrong answer -> correctness should FAIL ---
wrong_answer = "The time complexity of binary search is O(n), same as linear search."

bad_correctness_result = correctness_judge(
    inputs=question,
    outputs=wrong_answer,
    reference_outputs="O(log n), because the search space is halved on each step.",
)
print("\n=== Correctness eval (wrong answer, should FAIL) ===")
print(bad_correctness_result)

# --- 4. Conciseness eval: no reference needed, just judges the answer itself ---
conciseness_judge = create_llm_as_judge(
    prompt=CONCISENESS_PROMPT,
    model="openai:gpt-4o-mini",
)

rambling_answer = (
    "Well, that's a really interesting question, and to fully understand it, "
    "we first need to talk about what algorithms are in general, and how "
    "computer science as a field emerged, and then we can slowly work our way "
    "to sorting and searching algorithms, of which binary search is one, and "
    "eventually, after all that context, I can tell you that its time "
    "complexity happens to be O(log n)."
)

conciseness_result = conciseness_judge(
    inputs=question,
    outputs=rambling_answer,
)
print("\n=== Conciseness eval (rambling answer, should FAIL) ===")
print(conciseness_result)