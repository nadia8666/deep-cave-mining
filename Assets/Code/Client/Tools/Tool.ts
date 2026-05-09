import type { ItemStack } from "@Easy/Core/Shared/Inventory/ItemStack";
import { Env, EnvStart } from "@NauticalNomads/EnvDecorator/Code";
import { Data, type DataTemplate } from "Code/Shared/Core/Data";
import type Link from "@inkyaker/DualLink/Code";
import SelectionBox from "../Utility/SelectionBox";
import { Mouse } from "@Easy/Core/Shared/UserInput";

@EnvStart(Env.Client)
export abstract class Tool extends AirshipBehaviour {
	public Clicked = false;
	public Range: number = 5;
	protected LastCast: VoxelRaycastResult = {
		HitPosition: Vector3.zero,
		Hit: false,
		HitNormal: Vector3.zero,
		Distance: 0,
	};
	protected Data: Link<DataTemplate>;

	@Client()
	override Start() {
		this.Data = Data.LocalData().expect();
	}

	public OnMouseDown() {}
	public OnMouseUp() {}
	public OnEquip(_Stack: ItemStack) {}
	public OnUnequip() {}
	public OnUpdate(_World: VoxelWorld) {}

	public GetCastInfo() {
		const Camera = GameObject.FindWithTag("MainCamera").transform.parent;

		const Origin = Camera.position;
		const Direction = Camera.forward.mul(this.Range);

		return $tuple(true, Origin, Direction);
	}

	public RaycastSelection(World: VoxelWorld) {
		const [Success, Origin, Direction] = this.GetCastInfo();
		if (!Success) {
			return;
		}

		const Block = World.RaycastVoxel(Origin, Direction, this.Range);
		
		const Distance = Block.Hit
			? Block.HitPosition.sub(Origin).magnitude
			: this.Range;

		if (Distance > this.Range) {
			Block.Hit = false;
		}

		this.LastCast = Block;
		SelectionBox.gameObject.SetActive(Block.Hit);

		if (Block.Hit) {
			SelectionBox.transform.position = VoxelWorld.Floor(
				Block.HitPosition.add(Block.HitNormal.mul(-0.5)),
			);
		}
	}
}
