package com.ipa.englishlearningapi.dto;

import java.util.List;

public class WordResponse {


    private String word;

    private String ipa;

    private String meaning;

    private List<String> examples;



    public String getWord() {
        return word;
    }


    public void setWord(String word) {
        this.word = word;
    }



    public String getIpa() {
        return ipa;
    }


    public void setIpa(String ipa) {
        this.ipa = ipa;
    }



    public String getMeaning() {
        return meaning;
    }


    public void setMeaning(String meaning) {
        this.meaning = meaning;
    }



    public List<String> getExamples() {
        return examples;
    }


    public void setExamples(List<String> examples) {
        this.examples = examples;
    }

}