import { Env } from "./Env";
import testEnvVal from "./testEnvVal";

function noop() {}

export function EnvOnly<T>(env: Env) {
	return (target: any, method: string, descriptor: TypedPropertyDescriptor<T>) => {
		if (!testEnvVal(env)) {
			return {
				value: noop,
			};
		}
		return descriptor;
	};
}
