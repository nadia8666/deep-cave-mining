import { Asset } from "@Easy/Core/Shared/Asset";

const HasLoaded = new Map<string, unknown>()

export function LoadAsset<T>(AssetPath: string) {
    let Object = HasLoaded.get(AssetPath)
    
    if (!Object) {
        Object = Asset.LoadAsset<T extends unknown ? GameObject : T>(AssetPath)
        HasLoaded.set(AssetPath, Object)
    }

    return Object as T extends unknown ? GameObject : T
}