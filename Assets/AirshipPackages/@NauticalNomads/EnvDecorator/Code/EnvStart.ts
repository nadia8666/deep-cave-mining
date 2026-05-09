import { Env } from "./Env";
import testEnvVal from "./testEnvVal";

function noop() {}

export function EnvStart<T extends object>(env?: Env) {
	if (env === undefined) {
		env = Env.Server | Env.Client;
	}

	if (!testEnvVal(env)) {
		return (clz: T) => clz;
	}

	return (clz: T) => {
		const oldStart: Callback = "Start" in clz ? (clz.Start as Callback) : noop;

		let serverStart: Callback | undefined;
		let clientStart: Callback | undefined;

		if (testEnvVal(Env.Server) && "StartServer" in clz) {
			serverStart = clz.StartServer as Callback;
		}
		if (testEnvVal(Env.Client) && "StartClient" in clz) {
			clientStart = clz.StartClient as Callback;
		}

		let start: Callback;
		if (serverStart !== undefined && clientStart !== undefined) {
			start = (s: InferThis<T>) => {
				task.spawn(oldStart, s);
				task.spawn(serverStart, s);
				task.spawn(clientStart, s);
			};
		} else if (serverStart !== undefined) {
			start = (s: InferThis<T>) => {
				task.spawn(oldStart, s);
				task.spawn(serverStart, s);
			};
		} else if (clientStart !== undefined) {
			start = (s: InferThis<T>) => {
				task.spawn(oldStart, s);
				task.spawn(clientStart, s);
			};
		} else {
			start = oldStart;
		}

		(clz as any).Start = start;

		return clz;
	};
}
