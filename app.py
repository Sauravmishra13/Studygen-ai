import os

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
from google import genai
from google.genai import errors, types

load_dotenv()  # reads GEMINI_API_KEY from the .env file

app = Flask(__name__)

MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
MAX_TOPIC_LENGTH = 500

LEVELS = {
    "Beginner": "a beginner: use simple words, everyday examples and no assumed background",
    "Intermediate": "an intermediate student: assume basic knowledge and add some depth",
    "Advanced": "an advanced student: be technical, precise and in-depth",
}

OUTPUT_TYPES = {
    "Short Notes": (
        "Write concise revision notes on the topic. Use a short heading, "
        "bullet points for key ideas, bold for key terms, and end with a "
        "'Quick Recap' of 3 lines."
    ),
    "Detailed Explanation": (
        "Write a clear, detailed explanation of the topic. Use headings for "
        "sections: Introduction, Key Concepts, How It Works, Examples, and "
        "Conclusion. Keep paragraphs short."
    ),
    "Important Exam Questions": (
        "Write 10 important exam questions on the topic, mixing short-answer "
        "and long-answer questions. For each question, add a brief model "
        "answer or key points to include."
    ),
    "MCQs with Answers": (
        "Write 10 multiple-choice questions on the topic. Give four options "
        "(A, B, C, D) for each. After the questions, add an 'Answer Key' with "
        "the correct option and a one-line explanation for each."
    ),
}


def generate_with_gemini(prompt):
    """Send a prompt to Gemini and return the generated text."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "your_api_key_here":
        raise RuntimeError(
            "Gemini API key is missing. Add it to the .env file and restart the server."
        )

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model=MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=(
                "You are StudyGen AI, a friendly and accurate teacher. "
                "Write in Markdown. Do not add greetings or closing remarks. "
"Never use LaTeX or dollar signs for math. Write formulas in plain text "
"using symbols like ×, ÷, ², ³, √, Ω, Δ, for example: F = m × a, v² = u² + 2as."
            ),
            temperature=0.7,
        ),
    )
    if not response.text:
        raise RuntimeError("The AI returned an empty response. Try rephrasing the topic.")
    return response.text.strip()


def build_prompt(topic, level, output_type):
    return (
        f"Topic: {topic}\n"
        f"Audience: {LEVELS[level]}.\n\n"
        f"Task: {OUTPUT_TYPES[output_type]}"
    )


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/generate", methods=["POST"])
def generate():
    data = request.get_json(silent=True) or {}
    topic = str(data.get("topic", "")).strip()
    level = data.get("level", "")
    output_type = data.get("output_type", "")

    if not topic:
        return jsonify(error="Please enter a topic."), 400
    if len(topic) > MAX_TOPIC_LENGTH:
        return jsonify(error=f"Topic is too long (max {MAX_TOPIC_LENGTH} characters)."), 400
    if level not in LEVELS or output_type not in OUTPUT_TYPES:
        return jsonify(error="Please choose a valid level and output type."), 400

    try:
        text = generate_with_gemini(build_prompt(topic, level, output_type))
        return jsonify(result=text)
    except errors.APIError as e:
        if e.code == 429:
            msg = "Rate limit or quota reached. Wait a minute and try again."
        elif e.code in (400, 401, 403):
            msg = "Gemini rejected the request. Check that your API key in .env is valid."
        else:
            msg = f"Gemini API error ({e.code}). Please try again."
        return jsonify(error=msg), 502
    except RuntimeError as e:
        return jsonify(error=str(e)), 500
    except Exception:
        app.logger.exception("Unexpected error")
        return jsonify(
            error="Could not get a response from Gemini. Check your internet connection and try again."
        ), 500


if __name__ == "__main__":
    app.run(debug=True)