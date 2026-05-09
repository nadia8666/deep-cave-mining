import { LuauTween } from "@Easy/Core/Shared/Tween/Tween";
import { Bin } from "@Easy/Core/Shared/Util/Bin";

export class TweenContainer {
    public Connections = new Bin()

    public LoadTween<T extends LuauTween<any>>(TweenCollector: (Clean: () => void) => T, OnComplete?: () => void) {
        const Tween = TweenCollector(() => this.Clean())
        
        this.Connections.Add(Tween)
        this.Connections.Add(Tween.OnCompleted.Connect(() => {
            if (OnComplete) {
                OnComplete()
            }

            this.Clean()
        }))

        return Tween
    }

    public Clean() {
        this.Connections.Clean()
    }

    public Destroy() {
        this.Clean()
    }
}