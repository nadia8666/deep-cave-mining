import { Airship } from "@Easy/Core/Shared/Airship"
import { Game } from "@Easy/Core/Shared/Game"
import { TweenEasingFunction } from "@Easy/Core/Shared/Tween/EasingFunctions"
import { Tween } from "@Easy/Core/Shared/Tween/Tween"
import { NetworkUtil } from "@Easy/Core/Shared/Util/NetworkUtil"
import BlockBreakComponent from "Code/Components/BlockBreakComponent"
import FallDamageComponent from "Code/Components/FallDamageComponent"
import PlayerFlashlightComponent from "Code/Components/PlayerFlashlightComponent"
import { LoadAsset } from "Code/Shared/Common/LoadAsset"
import { Data, DataTemplate } from "Code/Shared/Core/Data"
import { Remotes } from "Code/Shared/Core/Remotes"
import WorldManager from "Code/Shared/Core/WorldManager"
import Link from "@inkyaker/DualLink/Code"
import ToolManager from "./ToolManager"
import UI from "./UI"
import { TweenContainer } from "Code/Shared/Common/WrappedTween"

@AirshipComponentMenu("Client/CoreClient")
export default class CoreClient extends AirshipSingleton {
	public Data: Link<DataTemplate>

	@Header("Behaviors")
	public Tools: ToolManager
	public UI: UI

	@Header("References")
	public DamageMaterial: Material

	private Tween = new TweenContainer()

	@Client()
	override Start() {
		const Net = Remotes

		this.Data = Data.LocalData().expect()
		this.Tools = ToolManager.Get()

		print("data ios ready!!")

		WorldManager.Get().BindEvents()

		Net.Voxel.GetState.client.FireServer()

		Remotes.Replication.UpdateBreakBlock.client.OnServerEvent(
			(NetworkID, Progress) => {
				const Identity = NetworkUtil.GetNetworkIdentity(NetworkID)

				if (Identity) {
					const Component =
						Identity.gameObject.GetAirshipComponent<BlockBreakComponent>()
					if (!Component) {
						return
					}

					Component.Progress = Progress
					Component.OnChange()
				}
			},
		)

		Remotes.Replication.SetLightStrength.client.OnServerEvent(
			(NetworkID, Level, Radius) => {
				const Identity = NetworkUtil.GetNetworkIdentity(NetworkID)

				if (Identity) {
					const Component = Identity.gameObject.GetAirshipComponent<PlayerFlashlightComponent>()
					if (!Component) {
						return
					}

					Component.Level = Level
					Component.Radius = Radius
					Component.UpdateLight()
				}
			},
		)

		Remotes.Replication.InstanceStarterObjects.client.OnServerEvent(
			CharacerID => {
				const Character = Airship.Characters.WaitForId(CharacerID, 10)
				if (!Character) {
					return
				}

				const Light = Instantiate(LoadAsset("Assets/Resources/Prefabs/CharacterLight.prefab"))
				Light.transform.SetParent(Character.transform)
				Light.transform.localPosition = new Vector3(0, 1.5, 0)

				const Lantern = Instantiate(LoadAsset("Assets/Resources/Prefabs/Lantern.prefab"))
				Lantern.transform.SetParent(Character.rig.master.FindChild("thigh.R"))
				Lantern.transform.localPosition = new Vector3(0.109, 0.129, 0.116)
				Lantern.transform.localRotation = Quaternion.Euler(184.203, -29.841, 15.248)

				if (Character === Game.localPlayer.character) {
					const Character = Game.localPlayer.character!
					const Rigid = Character.gameObject.GetComponent<Rigidbody>()!

					const Component = Character.gameObject.AddAirshipComponent<FallDamageComponent>()
					Component.RigidBody = Rigid
					Component.Character = Character
					Component.enabled = false
					task.delay(0.5, () => Component.enabled = true)

					Remotes.Replication.InstanceStarterObjects.client.FireServer(0)
				}
			},
		)
	
		Remotes.Replication.UpdateDoorState.client.FireServer(0)
	}

	public DamageEffect() {
		this.UI.DamageFrame.gameObject.SetActive(true)
		this.DamageMaterial.SetFloat("_Transparency", 0)

		this.Tween.LoadTween((Clean) => {
			return Tween.Number(TweenEasingFunction.OutCubic, 0.5, (Transparency) => this.DamageMaterial.SetFloat("_Transparency", Transparency), 0.5, 1)
		}, () => this.UI.DamageFrame.gameObject.SetActive(false)).Play()
	}

	@Client()
	override Update() {
		if (!$SERVER) {
			Data.Tick()
		}

		if (this.Data) {
			this.Data.PrepareReplicate()
		}
	}
}
