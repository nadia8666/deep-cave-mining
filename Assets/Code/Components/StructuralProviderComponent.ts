import WorldManager from "Code/Shared/Core/WorldManager";

export interface StrutInfo {
    SupportStrength: number
}

export default class StructuralProviderComponent extends AirshipBehaviour {
    public Strength: number

    override Start() {
        WorldManager.Get().Struts.set(this.transform.position, {
            SupportStrength: this.Strength
        })
    }

    override OnDestroy() {
        WorldManager.Get().Struts.delete(this.transform.position)
    }
}