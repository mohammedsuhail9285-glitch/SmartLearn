from typing import Annotated
from pydantic import BaseModel, ConfigDict, Field

EmailField = Annotated[
    str,
    Field(
        min_length=5,
        max_length=254,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
    ),
]


class UserPublic(BaseModel):
    id: str
    name: str
    email: str
    role: str
    profile: dict = Field(default_factory=dict)
    target: str | None = None


class AuthResponse(BaseModel):
    access_token: str
    refresh_token: str
    user: UserPublic


class HealthResponse(BaseModel):
    status: str
    demo: bool
    official_compliance: str
    integration_mode: str
    ai_mode: str
    db: str = "ok"


class Login(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailField
    password: str = Field(min_length=1, max_length=200)


class Register(Login):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=2, max_length=120)


class RefreshBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    refresh_token: str = Field(min_length=10, max_length=500)


class ClerkAuthBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=20, max_length=8192)
    email: str = Field(default="", max_length=254)
    name: str = Field(default="", max_length=120)


class Target(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role_id: str = Field(min_length=1, max_length=36)


class Submit(BaseModel):
    answers: dict[str, list[int] | str]


class Practical(BaseModel):
    course_id: str = Field(min_length=1, max_length=36)
    title: str = Field(min_length=2, max_length=200)
    content: str = Field(min_length=1, max_length=10000)


class Grade(BaseModel):
    criteria: list[float] = Field(min_length=1, max_length=20)
    feedback: str = Field(min_length=3, max_length=2000)


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question: str = Field(min_length=3, max_length=1000)


class Simulation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    course_ids: list[str] = Field(max_length=50)


class Profile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    designation: str = Field(default="", max_length=120)
    department: str = Field(default="", max_length=120)
    experience: int = Field(default=0, ge=0, le=60)
    qualifications: str = Field(default="", max_length=1000)


class QuestionResolveBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question_text: str = Field(min_length=3, max_length=2000)
    class_level: str = Field(default="", max_length=32)
    subject: str = Field(default="", max_length=64)


class Requirement(BaseModel):
    skill: str = Field(min_length=2, max_length=80)
    target: float = Field(gt=0, le=100)
    weight: float = Field(gt=0, le=100)


class RoleInput(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    requirements: list[Requirement] = Field(min_length=1, max_length=50)


class LessonInput(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    content: str = Field(min_length=10, max_length=20000)


class CriterionInput(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    maximum: float = Field(gt=0, le=100)


class CourseInput(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    description: str = Field(min_length=10, max_length=2000)
    skills: list[str] = Field(min_length=1, max_length=20)
    hours: int = Field(ge=1, le=500)
    lessons: list[LessonInput] = Field(min_length=1, max_length=100)
    rubric: list[CriterionInput] = Field(min_length=1, max_length=20)


class RoleUpdate(BaseModel):
    role: str


class PassportAttestBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    hash: str = Field(min_length=64, max_length=64)
    learner_name: str = Field(min_length=1, max_length=120)
    target_role: str = Field(default="Unassigned", max_length=120)
    readiness: float = Field(ge=0, le=100)
    competencies: list[dict] = Field(default_factory=list)
    generated_at: str = Field(min_length=10, max_length=64)


class ResetPassword(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=20, max_length=200)
    password: str = Field(min_length=10, max_length=200)


class AdaptiveAnswer(BaseModel):
    answer: list[int] | str


class AuthoredQuestion(BaseModel):
    prompt: str = Field(min_length=3, max_length=1000)
    type: str = "single"
    options: list[str] = Field(default_factory=list, max_length=10)
    correct: list[int] | str
    explanation: str = Field(min_length=3, max_length=2000)
    difficulty: int = Field(ge=1, le=5, default=3)


class AssessmentInput(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    skill: str = Field(min_length=2, max_length=80)
    questions: list[AuthoredQuestion] = Field(min_length=1, max_length=100)


class ContactInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=2, max_length=120)
    email: EmailField
    message: str = Field(min_length=10, max_length=3000)


class SimulationComparison(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ids: list[str] = Field(min_length=2, max_length=5)


class DraftEdit(BaseModel):
    questions: list[AuthoredQuestion] = Field(min_length=1, max_length=100)


class SamplingInput(BaseModel):
    sample_size: int = Field(ge=2, le=500)
    trials: int = Field(ge=10, le=1000, default=200)
