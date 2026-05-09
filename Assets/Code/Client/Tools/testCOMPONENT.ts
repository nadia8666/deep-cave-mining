import { Mouse } from "@Easy/Core/Shared/UserInput"

export default class testCOMPONENT extends AirshipBehaviour {
    public world: VoxelWorld
    public camera: Camera

    Update() {
        const Ray = this.camera.ScreenPointToRay(Mouse.GetPositionVector3(), MonoOrStereoscopicEye.Mono)
        const Block = this.world.RaycastVoxel(Ray.origin, Ray.direction, 15) // get target position

        if (Block.Hit) {
            const TargetPos = VoxelWorld.Floor(Block.HitPosition.sub(Block.HitNormal.mul(0.5))) // ensure it's always the correct pos
            this.world.WriteVoxelAt(TargetPos, this.world.voxelBlocks.GetBlockIdFromStringId("@Easy/Default:Dirt"), true)
        }
    }
}