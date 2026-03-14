# Pandora — 에이전트 네이티브 레포 템플릿

[![en](https://img.shields.io/badge/lang-English-blue.svg)](README.md)
[![ko](https://img.shields.io/badge/lang-한국어-red.svg)](README.ko.md)
[![ja](https://img.shields.io/badge/lang-日本語-green.svg)](README.ja.md)

개발 라이프사이클 전체(이슈 → 개발 → 검증 → 리뷰 → 머지 → 배포)를 AI 에이전트가 수행하고, 사람이 승인 게이트를 관리하는 GitHub 템플릿 레포지토리입니다.

## 동작 방식

### 파이프라인 개요

```mermaid
flowchart LR
    Issue["📋 이슈\n(agent:dev)"]
    Dev["🤖 Dev 에이전트"]
    PR["📝 Pull Request"]
    Verify["🧪 Verify 에이전트"]
    Review["🔍 Review 에이전트"]
    Human["👤 사람 리뷰"]
    Merge["🔀 Merge 에이전트"]
    Deploy["🚀 Deploy 에이전트"]
    Prod["✅ 프로덕션"]

    Issue -->|라벨 트리거| Dev
    Dev -->|생성| PR
    PR -->|오픈| Verify
    Verify -->|통과| Review
    Review -->|리포트 게시| Human
    Human -->|승인| Merge
    Merge -->|main 머지| Deploy
    Deploy --> Prod

    style Issue fill:#e1f5fe
    style Human fill:#fff3e0
    style Prod fill:#e8f5e9
```

### 상세 스테이지 흐름

```mermaid
stateDiagram-v2
    [*] --> 이슈 : 이슈 생성 + agent&#58;dev 라벨

    이슈 --> Dev : dev.yml 트리거
    Dev --> PR : 브랜치 생성, 코드 커밋

    PR --> Verify : verify.yml 트리거
    Verify --> 하네스발견 : verify-harness-*.yml 탐색
    하네스발견 --> 하네스실행 : 각 하네스 실행
    하네스실행 --> 결과집계 : 결과 수집
    결과집계 --> 검증리포트 : 검증 리포트 게시

    검증리포트 --> Review : review.yml 트리거 (검증 성공 시)
    Review --> 리뷰리포트 : 리뷰 리포트 게시

    리뷰리포트 --> 사람게이트 : 사람이 PR 검토
    사람게이트 --> 피드백 : 변경 요청
    사람게이트 --> Merge : 승인

    피드백 --> Dev : feedback.yml 트리거
    Dev --> PR : 업데이트 푸시

    Merge --> Main : merge.yml이 PR 머지
    Main --> Deploy : deploy.yml 트리거
    Deploy --> [*] : 헬스체크 + 리포트

    state 사람게이트 {
        direction LR
        리포트확인 --> 판단
    }
```

### 피드백 루프

사람이 PR에 코멘트를 남기면 피드백 루프가 동작합니다 — 리뷰어가 만족할 때까지 에이전트가 반복합니다.

```mermaid
sequenceDiagram
    participant H as 👤 사람
    participant GH as GitHub
    participant F as 🤖 피드백 에이전트
    participant V as 🧪 Verify 에이전트
    participant R as 🔍 Review 에이전트

    H->>GH: PR에 코멘트
    GH->>F: feedback.yml 트리거
    F->>F: 코멘트 읽기, 요청 분석
    F->>GH: 코드 변경 푸시
    GH->>V: verify.yml 트리거
    V->>GH: 검증 리포트 게시
    GH->>R: review.yml 트리거
    R->>GH: 리뷰 리포트 게시
    H->>GH: 재검토
    alt 만족
        H->>GH: PR 승인
    else 추가 작업 필요
        H->>GH: 다시 코멘트
        GH->>F: feedback.yml 트리거 (반복)
    end
```

## 빠른 시작

1. **템플릿 사용** — GitHub에서 "Use this template" 클릭하여 레포 생성
2. **시크릿 설정** — 레포 시크릿에 `ANTHROPIC_API_KEY` (선택적으로 `OPENAI_API_KEY`, `GEMINI_API_KEY`) 추가
3. **설정** — `.agent/config.yml`에서 원하는 프로바이더와 모델 지정
4. **컨텍스트 작성** — `.agent/context/architecture.md`와 `.agent/context/conventions.md` 작성
5. **이슈 생성** — `agent:dev` 라벨을 붙이면 파이프라인이 자동으로 동작

## 아키텍처

### 엔진 내부 구조

```mermaid
flowchart TB
    CLI["CLI 진입점\n(index.ts)"]
    Config["설정 파서\n(Zod + YAML)"]
    Resolver["프로바이더 리졸버\n(자동 감지)"]

    subgraph Providers["프로바이더 레이어"]
        direction LR
        Anthropic["Anthropic\nSDK"]
        OpenAI["OpenAI\nSDK"]
        Google["Google AI\nSDK"]
        LiteLLM["LiteLLM\n프록시"]
    end

    subgraph Loaders["로더 시스템"]
        direction LR
        PromptLoader["프롬프트\n로더"]
        SkillLoader["스킬\n로더"]
        McpLauncher["MCP\n런처"]
    end

    ImportResolver["임포트 리졸버\n(SHA 고정)"]
    MultiRunner["멀티 러너\n(병렬 실행)"]
    Reporter["리포터\n(PR 코멘트)"]

    CLI --> Config
    Config --> Resolver
    Resolver --> Providers
    CLI --> Loaders
    PromptLoader --> ImportResolver
    Providers --> MultiRunner
    MultiRunner --> Reporter
    Reporter -->|Octokit| GitHub["GitHub API"]

    style Providers fill:#f3e5f5
    style Loaders fill:#e8eaf6
```

### 계층형 설정

프롬프트, 스킬, MCP 서버는 계층형 오버라이드 시스템을 따릅니다:

```mermaid
flowchart LR
    subgraph Layers["설정 해석 순서"]
        direction TB
        Baseline["📦 베이스라인\n(템플릿 기본값)"]
        Import["📥 임포트\n(외부, SHA 고정)"]
        Override["✏️ 프로젝트 오버라이드\n(사용자 커스터마이징)"]
    end

    Baseline -->|대체| Import
    Import -->|대체| Override
    Override --> Final["최종 설정"]

    style Baseline fill:#e3f2fd
    style Import fill:#fff3e0
    style Override fill:#e8f5e9
    style Final fill:#f3e5f5
```

### 프로바이더 해석 흐름

```mermaid
flowchart TD
    Start["스테이지 요청\n(예: 'dev')"]
    CheckStage{"멀티 프로바이더\n설정?"}
    MultiFilter["가용 키 기준\n필터링"]
    SingleResolve["단일 프로바이더\n이름 해석"]
    CheckAvail{"프로바이더\n사용 가능?"}
    Fallback{"폴백\n설정됨?"}
    UseFallback["폴백\n프로바이더 사용"]
    UseAny["가용한 아무\n프로바이더 사용"]
    Error["❌ 에러:\n프로바이더 없음"]
    Result["✅ ResolvedProvider\n(이름, 모델, 드라이버)"]

    Start --> CheckStage
    CheckStage -->|예| MultiFilter --> Result
    CheckStage -->|아니오| SingleResolve --> CheckAvail
    CheckAvail -->|예| Result
    CheckAvail -->|아니오| Fallback
    Fallback -->|예| UseFallback --> Result
    Fallback -->|아니오| UseAny
    UseAny -->|가용| Result
    UseAny -->|없음| Error
```

### 디렉토리 구조

```
.agent/
├── config.yml          # 파이프라인 설정
├── imports.yml         # 외부 스킬/프롬프트 임포트
├── engine/             # TypeScript 오케스트레이션 엔진
│   └── src/
│       ├── config.ts           # Zod 기반 설정 파서
│       ├── index.ts            # CLI 진입점
│       ├── providers/          # LLM 프로바이더 어댑터
│       ├── loader/             # 프롬프트, 스킬, MCP 로더
│       ├── resolver/           # 임포트 리졸버
│       └── reporter/           # PR 코멘트 포매터
├── prompts/            # 스테이지별 에이전트 프롬프트
├── skills/             # 에이전트 스킬 (번들 + 커스텀)
├── mcps/               # MCP 서버 설정
└── context/            # 프로젝트 컨텍스트 문서

.github/
└── workflows/
    ├── dev.yml         # 이슈 → PR 파이프라인
    ├── verify.yml      # 테스트 하네스 오케스트레이터
    ├── review.yml      # AI 코드 리뷰
    ├── feedback.yml    # 사람 피드백 → 에이전트 반영
    ├── merge.yml       # 승인 시 자동 머지
    └── deploy.yml      # 머지 후 배포
```

## 설정

### 프로바이더

Pandora는 다중 LLM 프로바이더를 지원합니다:

| 프로바이더 | 환경 변수 | 드라이버 |
|---|---|---|
| Anthropic | `ANTHROPIC_API_KEY` | direct |
| OpenAI | `OPENAI_API_KEY` | direct |
| Google (API Key) | `GEMINI_API_KEY` | direct |
| Google (Vertex AI) | `GOOGLE_APPLICATION_CREDENTIALS` + `VERTEX_PROJECT` | direct |
| 모든 프로바이더 (LiteLLM) | `LITELLM_BASE_URL` + `LITELLM_API_KEY` | litellm |

### 멀티 프로바이더 교차 검증

리뷰 같은 중요 스테이지에서는 여러 프로바이더를 병렬로 실행할 수 있습니다:

```mermaid
flowchart LR
    Request["에이전트\n요청"]
    subgraph Parallel["Promise.allSettled"]
        direction TB
        A["Anthropic\n(주)"]
        B["OpenAI"]
    end
    Aggregate["결과\n집계"]
    Report["PR 코멘트\n(양쪽 의견 포함)"]

    Request --> Parallel
    A --> Aggregate
    B --> Aggregate
    Aggregate --> Report
```

### 커스터마이징

- **프롬프트:** `.agent/prompts/overrides/`에서 스테이지 프롬프트 오버라이드
- **스킬:** `.agent/skills/`에 커스텀 스킬 추가 후 `baseline.yml`에 등록
- **MCP:** `.agent/mcps/`에 프로젝트 전용 MCP 서버 추가
- **컨텍스트:** 아키텍처, 컨벤션, 서비스 문서 작성

자세한 내용은 [에이전트 네이티브 가이드](docs/agent-native-guide.md)를 참고하세요.

## 검증 하네스 라이프사이클

테스트 하네스는 코드베이스와 함께 성장하는 누적 프로젝트 자산입니다:

```mermaid
flowchart TD
    Change["코드 변경\n(PR)"]
    Analyze["영향 분석\n(어떤 영역이 영향받는가?)"]
    CheckExist{"기존\n하네스?"}
    Evaluate["커버리지 평가\n(여전히 충분한가?)"]
    Sufficient{"커버리지\n충분?"}
    Update["하네스 업데이트\n(테스트 케이스 추가)"]
    Create["새 하네스 생성\n(verify-harness-*.yml)"]
    NoChange["변경\n불필요"]
    Verify["verify.yml\n전체 하네스 실행"]

    Change --> Analyze
    Analyze --> CheckExist
    CheckExist -->|예| Evaluate
    CheckExist -->|아니오| Create
    Evaluate --> Sufficient
    Sufficient -->|예| NoChange
    Sufficient -->|아니오| Update
    Update --> Verify
    Create --> Verify
    NoChange --> Verify

    style Create fill:#e8f5e9
    style Update fill:#fff3e0
```

## 요구 사항

- GitHub Actions 셀프호스티드 러너 (ARC/Kubernetes 권장)
- Node.js 20+
- LLM 프로바이더 API 키 1개 이상

## 라이선스

MIT
