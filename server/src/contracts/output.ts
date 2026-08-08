/**
 * Output Schema — AI 生成的代码产物
 * 依据：AI Pipeline 状态机.md §9 + openapi.yaml GenerationOutput
 */

export type OutputType = "CPP" | "REGISTRATION" | "SQL" | "TEST" | "DOCUMENTATION";

export interface GenerationOutput {
  id: string;
  generation_id: string;
  output_type: OutputType;
  file_path: string | null;
  language: string | null;
  content: string;
  version: number;
}

export interface ImplementationPlan {
  script_type: string;
  architecture: Record<string, boolean | string>;
  files: string[];
  dependencies: string[];
  database_changes: string[];
  registration?: {
    script_name: string;
    registration_function: string;
  };
  risks: string[];
}

/** C++ Generator 输出契约 */
export interface CppOutputContract {
  files: Array<{
    path: string;
    language: string;
    content: string;
  }>;
}

/** Registration Generator 输出契约 */
export interface RegistrationOutputContract {
  function: string;
  content: string;
}

/** SQL Generator 输出契约 */
export interface SqlOutputContract {
  database: string;
  statements: Array<{
    content: string;
    requires_confirmation: boolean;
  }>;
}

/** Test Generator 输出契约 */
export interface TestOutputContract {
  functional: string[];
  boundary: string[];
  regression: string[];
  database: string[];
  deployment: string[];
}
