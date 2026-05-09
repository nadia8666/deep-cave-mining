import { Airship, Platform } from "@Easy/Core/Shared/Airship";
import Character from "@Easy/Core/Shared/Character/Character";
import Framework from "./Framework";
import { Env, EnvStart } from "@NauticalNomads/EnvDecorator/Code";
import { Bin } from "@Easy/Core/Shared/Util/Bin";
import { Player } from "@Easy/Core/Shared/Player/Player";
import { Asset } from "@Easy/Core/Shared/Asset";
import { Data } from "Code/Shared/Core/Data";
import { Remotes } from "Code/Shared/Core/Remotes";
import { ItemStack } from "@Easy/Core/Shared/Inventory/ItemStack";
import { Game } from "@Easy/Core/Shared/Game";
import CharacterAssetComponent from "Code/Components/CharacterAssetComponent";

@EnvStart(Env.Server)
export default class CharacterSpawner extends AirshipSingleton {
	public RegisteredMap = new Map<string, boolean>()

	@Server()
	public LoadCharacter(Player: Player) {
		let SavedInventory: { Type: string, Amount: number }[] = []
		if (Player.character) {
			const Inventory = Player.character.inventory!.GetAllItems()

			for (const [Slot, Item] of pairs(Inventory)) {
				const IsPick = Item.itemType.find("Pickaxe")[0] !== undefined
				if (!IsPick) {
					SavedInventory[Slot] = { Type: Item.itemType, Amount: Item.amount }
				}
			}

			Player.character.Despawn()
		}


		Player.SpawnCharacter(GameObject.FindGameObjectWithTag("Spawner").transform.position, {
			lookDirection: GameObject.FindGameObjectWithTag("Spawner").transform.forward
		})

		task.spawn(() => {
			Player.WaitForCharacter(10)

			if (Player && Player.character) {
				const Character = Player.character!
				Framework.Get().LoadInitialItems(Player)

				for (const [_, Item] of pairs(SavedInventory)) {
					Player.character.inventory!.AddItem(new ItemStack(Item.Type, Item.Amount))
				}

				Remotes.Replication.InstanceStarterObjects.server.FireAllClients(Character.id)

				Character.gameObject.AddAirshipComponent<CharacterAssetComponent>().AddItems(Player, Character)
			}

			SavedInventory.clear()
		})
	}

	@Server()
	public StartServer(): void {
		const Main = Framework.Get()

		const ConnectionMap = new Map<Player, Bin>()

		// Fired when players join the game
		Airship.Players.ObservePlayers((Player) => {
			while (Player.userId === "loading") {
				task.wait()

				if (!Player.IsConnected()) { break }
			}

			if (!Player.IsConnected()) { return }

			Framework.Get().ListServer(`${Player.username}`)

			const Connections = new Bin()
			ConnectionMap.set(Player, Connections)

			Framework.Get().BindConnections(Connections, Player)

			if (!this.RegisteredMap.get(Player.userId)) {
				this.LoadCharacter(Player)

				this.RegisteredMap.set(Player.userId, true)
			}
		});

		Airship.Damage.onDeath.Connect((damageInfo) => {
			const character = damageInfo.gameObject.GetAirshipComponent<Character>();
			character?.Despawn();

			if (Airship.Characters.GetCharacters().size() <= 0) {
				Platform.Server.Transfer.TransferGroupToGame(Airship.Players.GetPlayers(), Game.gameId)
			}
		});

		Airship.Players.onPlayerDisconnected.Connect((Player) => {
			const Bin = ConnectionMap.get(Player)

			if (Bin) {
				ConnectionMap.delete(Player)

				Bin.Clean()
			}

			// i do not know hwo tom ake the server closed
			if (Airship.Players.GetPlayers().size() <= 0) {
				warn("server closing!")
				Framework.Get().Delist()
			}
		})

		Main.OnLoaded()
	}

	public RefreshRegisteredMap() {
		const IDs = []

		for (const [_, Player] of pairs(Airship.Players.GetPlayers())) {
			if (Player.userId !== "loaded") {
				IDs.push(Player.userId)
			}
		}

		for (const [Index] of pairs(this.RegisteredMap)) {
			if (!IDs.find((ID) => {
				return ID === Index
			})) {
				this.RegisteredMap.delete(Index)
			}
		}
	}
}
