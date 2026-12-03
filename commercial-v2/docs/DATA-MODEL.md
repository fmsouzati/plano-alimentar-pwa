# Modelo de dados inicial

## Entidades

```text
User
├── UserRole
├── AthleteProfile
└── TrainerProfile
      ├── TrainerModality
      └── ProfessionalCredential

AthleteTrainerRelationship

Assessment

SportRoutine
└── SportRoutineSession

PlanGenerationRun

TrainingPlan
└── TrainingPlanVersion
      └── PlanApproval

Notification
TimelineEvent
AuditLog
```

## Relações

```text
User ──< UserRole
User ──1 AthleteProfile
User ──1 TrainerProfile ──< ProfessionalCredential
TrainerProfile ──< TrainerModality

Athlete >──< Trainer via AthleteTrainerRelationship

Athlete ──< Assessment
Athlete ──< SportRoutine ──< SportRoutineSession
Athlete ──< TrainingPlan ──< TrainingPlanVersion ──< PlanApproval
Athlete ──< TimelineEvent
```

## Versionamento

- nova avaliação = nova linha;
- reavaliação referencia avaliação anterior;
- nova rotina = `version_number + 1`;
- nova geração/edição de plano = nova `TrainingPlanVersion`;
- aprovação aponta para versão específica;
- histórico não depende da assinatura ativa.

## Estados

### AthleteTrainerRelationship
`PENDING`, `ACTIVE`, `TRANSITION`, `ENDED`, `REJECTED`

### TrainingPlan
`DRAFT`, `ACTIVE`, `COMPLETED`, `CANCELLED`, `ARCHIVED`

### TrainingPlanVersion
`DRAFT`, `DRAFT_AI`, `DRAFT_ATHLETE_AI`, `UNDER_REVIEW`, `APPROVED`, `PUBLISHED`, `ARCHIVED`

### ProfessionalCredential
`NOT_PROVIDED`, `PROVIDED`, `PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`, `EXPIRED`
