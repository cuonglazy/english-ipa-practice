package com.ipa.englishlearningapi.dto;

public class GenerateRequest {


    private String topic;


    private int quantity;



    public String getTopic() {
        return topic;
    }


    public void setTopic(String topic) {
        this.topic = topic;
    }



    public int getQuantity() {
        return quantity;
    }


    public void setQuantity(int quantity) {
        this.quantity = quantity;
    }

}