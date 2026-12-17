# 게임 개발

이 폴더를 게임 프로젝트 루트로 사용한다. Superpowers v7.1.0의 스킬은 .agents/skills/에 있다.
출처 https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195

- 게임 개발 시작 시 .agents/skills/using-superpowers/SKILL.md를 읽고, 필요한 스킬의 SKILL.md를 직접 읽어 적용한다. 사용자 지시와 기존 작업 규칙을 우선한다.
- 새 게임은 brainstorming으로 핵심 행동, 목표, 실패 조건을 정하고 가장 작은 플레이 가능 버전부터 만든다. 큰 변경은 writing-plans와 executing-plans를 활용한다.
- 점수, 충돌, 승패 등 규칙은 test-driven-development로 검증한다. 시간과 난수를 통제해 재현할 수 있도록 한다.
- 버그는 systematic-debugging으로 재현하고 회귀 테스트를 추가한다.
- 완료 전 verification-before-completion을 적용한다. 가능한 환경에서 실제로 시작, 조작, 종료, 재시작을 확인하고 자동 테스트 결과와 직접 플레이하지 못한 부분을 구분해 보고한다.
