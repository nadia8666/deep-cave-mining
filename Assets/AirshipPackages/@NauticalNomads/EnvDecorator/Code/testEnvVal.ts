import { Game } from "@Easy/Core/Shared/Game";
import { Env } from "./Env";

function envVal() {
	const isServer = Game.IsServer();
	const isClient = Game.IsClient();

	let envValue = 0;
	if (isServer) {
		envValue |= Env.Server;
	}
	if (isClient) {
		envValue |= Env.Client;
	}

	return envValue;
}

export default function testEnvVal(env: Env) {
	return (envVal() & env) !== 0;
}
