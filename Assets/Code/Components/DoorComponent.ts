import { TweenEasingFunction } from "@Easy/Core/Shared/Tween/EasingFunctions"
import { LuauTween, Tween } from "@Easy/Core/Shared/Tween/Tween"
import { Bin } from "@Easy/Core/Shared/Util/Bin"
import { TweenContainer } from "Code/Shared/Common/WrappedTween"
import { Remotes } from "Code/Shared/Core/Remotes"

export default class DoorComponent extends AirshipBehaviour {
    public OpenedProgress: number = 0
    private LastProgress: number = 0
    private Tween = new TweenContainer()

    public DoorLeft: GameObject
    public DoorRight: GameObject

    public Collider: BoxCollider

    override Start() {
        this.ChangeValue(0)

        if ($CLIENT) {
            Remotes.Replication.UpdateDoorState.client.OnServerEvent((Progress) => {
                this.OpenedProgress = Progress
                this.OnChange()
            })
        }
    }

    private ChangeValue(OpenProgress: number) {
        this.DoorLeft.transform.localPosition = new Vector3(0, 4, -OpenProgress * 4)
        this.DoorRight.transform.localPosition = new Vector3(0, 4, OpenProgress * 4)
    }

    public OnChange() {
        this.Tween.LoadTween((Clean) => {
            return Tween.Number(TweenEasingFunction.OutBack, .5, (Value) => {
                if (this.gameObject.IsDestroyed()) { 
                    Clean()

                    return
                }

                this.ChangeValue(Value)
            }, this.LastProgress, this.OpenedProgress)
        }).Play()

        this.Collider.enabled = this.OpenedProgress !== 1

        this.LastProgress = this.OpenedProgress
    }
}