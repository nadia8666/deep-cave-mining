import { Asset } from "@Easy/Core/Shared/Asset";
import type { ItemStack } from "@Easy/Core/Shared/Inventory/ItemStack";
import { Env, EnvStart } from "@NauticalNomads/EnvDecorator/Code";
import type LadderComponent from "Code/Components/LadderComponent";
import type LanternLightComponent from "Code/Components/LanternLightComponent";
import { Remotes } from "Code/Shared/Core/Remotes";
import SelectionBox from "../Utility/SelectionBox";
import { Tool } from "./Tool";

@EnvStart(Env.Client)
export default class Placable extends Tool {
	private Active = false;
	private Model: GameObject | undefined;

	public StartClient() {}

	override OnUpdate(World: VoxelWorld) {
		this.RaycastSelection(World);

		if (this.Model) {
			const TargetPos = SelectionBox.transform.position.add(
				this.LastCast.HitNormal,
			);
			const ValidBlock =
				this.LastCast.Hit &&
				SelectionBox.activeSelf &&
				World.ReadVoxelAt(TargetPos) === 0;

			this.Model.SetActive(ValidBlock);
			this.Model.transform.position = TargetPos.add(new Vector3(0.5, 0.5, 0.5));
		}
	}

	override OnMouseDown() {
		if (this.Model?.activeSelf) {
			Remotes.Placable.PlaceItem.client.FireServer(
				this.Model.name as "GroundLantern",
				this.Model.transform.position.sub(new Vector3(0.5, 0.5, 0.5)),
			);
		}
	}

	override OnEquip(Stack: ItemStack) {
		this.Active = true;

		const ID = Stack.itemType;
		const Prefab = Asset.LoadAssetIfExists(
			`Assets/Resources/Placable/${ID}.prefab`,
		);

		if (Prefab) {
			this.Model = Instantiate(Prefab);
			this.Model.name = ID;

			if (ID === "GroundLantern") {
				const Component =
					this.Model.GetAirshipComponent<LanternLightComponent>();

				if (Component) {
					Component.Enabled = false;
					Component.OnChange();
				}
			}

			if (ID === "LadderStrut") {
				const Component = this.Model.GetAirshipComponent<LadderComponent>();

				if (Component) {
					Component.Enabled = false;
				}
			}
		}
	}

	override OnUnequip() {
		this.Active = false;

		if (this.Model) {
			Destroy(this.Model);
			this.Model = undefined;
		}
	}
}
