import { NetworkSignal } from "@Easy/Core/Shared/Network/NetworkSignal";
import { Registry } from "../Common/Registry";

export const Remotes = {
	Pickaxe: {
		Mine: new NetworkSignal<[Vector3|Vector3[]]>("Pickaxe:Mine")
	},

	Voxel: {
		FillRegion: new NetworkSignal<[Vector3[], number[]]>("Voxel:FillRegion"),
		SetBlock: new NetworkSignal<[Vector3, number]>("Voxel:SetBlock"),
		GetState: new NetworkSignal<[]>("Voxel:GetState"),
		ClearWorld: new NetworkSignal<[]>("Voxel:ClearWorld"),
	},

	Shop: {
		BuyItem: new NetworkSignal<[keyof typeof Registry["Items"], number]>("Shop:BuyItem"),
	},

	Placable: {
		PlaceItem: new NetworkSignal<[keyof typeof Registry["Items"], Vector3]>("Placable:PlaceItem"),
	},

	Replication: {
		UpdateBreakBlock: new NetworkSignal<[number, number]>("Replication:UpdateBreakBlock"),
		SetLightStrength: new NetworkSignal<[number, number, number]>("Replication:SetLightStrength"),
		UpdateDoorState: new NetworkSignal<[number]>(`Replication:UpdateDoorState`),

		InstanceStarterObjects: new NetworkSignal<[number]>(`Replication:InstanceStarterObjects`),
	},

	Player: {
		FallDamage: new NetworkSignal<[number]>("Player:FallDamage"),
		Heal: new NetworkSignal<[]>("Player:Heal")
	}
};