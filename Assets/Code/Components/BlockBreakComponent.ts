import { TweenEasingFunction } from "@Easy/Core/Shared/Tween/EasingFunctions"
import { Tween } from "@Easy/Core/Shared/Tween/Tween"
import { TweenContainer } from "Code/Shared/Common/WrappedTween"

@AirshipComponentMenu("Component/BlockBreak")
export default class BlockBreakComponent extends AirshipBehaviour {
    public Progress: number = 0
    private LastProgress: number = 0
    private Tween = new TweenContainer()

    override Start() {
        for (const [_, transform] of pairs(this.gameObject.GetComponentsInChildren<Transform>())) {
            if (transform === this.transform) { continue }
            transform.localScale = new Vector3(0, 0, 1)
        }

        this.transform.localScale = new Vector3(.46, .46, .46)
    }

    public OnChange() {
        this.Tween.LoadTween((Clean) => {
            return Tween.Number(TweenEasingFunction.OutBack, .25, (Value) => {
                if (this.gameObject.IsDestroyed()) {
                    Clean()
                    return
                }

                for (const [_, transform] of pairs(this.gameObject.GetComponentsInChildren<Transform>())) {
                    if (transform === this.transform) { continue }

                    transform.localScale = new Vector3(Value, Value, 1)
                }
            }, this.LastProgress, this.Progress)
        }).Play()

        this.LastProgress = this.Progress
    }
}