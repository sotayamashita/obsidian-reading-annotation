export interface AnnotationType {
	id: string;
	label: string;
	icon: string;
}

export const ANNOTATION_DIR = "annotation";

export const ANNOTATION_TYPES = [
	{ icon: "lightbulb", id: "surprise", label: "驚き" },
	{ icon: "heart", id: "resonance", label: "共感" },
	{ icon: "help-circle", id: "question", label: "疑問" },
	{ icon: "alert-triangle", id: "caution", label: "注意" },
	{ icon: "star", id: "important", label: "重要" },
	{ icon: "pencil", id: "note", label: "メモ" },
] as const satisfies readonly AnnotationType[];

export const getAnnotationType = (id: string): AnnotationType | undefined =>
	ANNOTATION_TYPES.find((t) => t.id === id);

export const isAnnotationPath = (path: string, directory = ANNOTATION_DIR): boolean =>
	path.startsWith(`${directory}/`);
